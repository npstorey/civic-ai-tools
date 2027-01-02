// Tests for the probe: node --test scripts/onboarding/probe.test.mjs
//
// Offline. The servers are this folder's own fixtures, and `curl` and the package mode's `npm` are
// stand-ins. Repository mode runs the real `git` and `npm` on small repositories made here, whose only
// dependency is another local folder; the proxy variables point at a closed port, so a call that tried the
// network would fail. Everything is written under one temporary folder.

import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toolsSha256 } from './probe.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const PROBE = path.join(HERE, 'probe.mjs');
const FIXTURES = path.join(HERE, '__fixtures__');
const ROOT = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'probe-test-')));
after(() => fs.rmSync(ROOT, { recursive: true, force: true, maxRetries: 3 }));

const DECOY = 'decoy-from-the-callers-shell';
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const readLines = (file) => fs.readFileSync(file, 'utf8').trim().split('\n');
let made = 0;
const folder = () => {
  const dir = path.join(ROOT, String(++made));
  fs.mkdirSync(dir);
  return dir;
};
const writeProgram = (file, text) => fs.writeFileSync(file, text, { mode: 0o755 });

/** Run the probe from a shell that holds a decoy variable. `bin` holds stand-ins, first on PATH. */
async function probe(argv, { bin } = {}) {
  const dir = folder();
  const tmp = path.join(dir, 'tmp');
  const out = path.join(dir, 'out');
  fs.mkdirSync(tmp);
  const closed = 'http://127.0.0.1:9';
  const env = { ...process.env, PATH: [bin, path.dirname(process.execPath), process.env.PATH].filter(Boolean).join(path.delimiter), TMPDIR: tmp, DECOY, HTTPS_PROXY: closed, HTTP_PROXY: closed, https_proxy: closed, http_proxy: closed };
  const done = await new Promise((resolve) => {
    execFile(process.execPath, [PROBE, '--capture-date', '2026-01-02', '--out', out, ...argv], { env, timeout: 50_000 }, (error, stdout, stderr) => resolve({ code: error ? (error.code ?? 'killed') : 0, stdout, stderr }));
  });
  assert.deepEqual(fs.readdirSync(tmp).filter((n) => n.startsWith('onboarding-probe-')), [], 'the temporary folder is removed');
  return { ...done, out, wrote: fs.existsSync(out), capture: () => readJson(path.join(out, 'capture.json')), summary: () => readJson(path.join(out, 'summary.json')) };
}

const gitEnv = { PATH: process.env.PATH, HOME: ROOT, GIT_CONFIG_NOSYSTEM: '1' };
/** A local git repository holding the stdio server, with `files` over it. */
function repository({ manifest = {}, files = {} } = {}) {
  const dir = folder();
  fs.copyFileSync(path.join(FIXTURES, 'stdio-server.cjs'), path.join(dir, 'server.cjs'));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'example', version: '0.0.0', bin: 'server.cjs', ...manifest }));
  for (const [name, text] of Object.entries(files)) writeProgram(path.join(dir, name), text);
  const git = (...argv) => execFileSync('git', ['-C', dir, ...argv], { env: gitEnv, stdio: 'pipe', encoding: 'utf8' }).trim();
  git('init', '--quiet');
  git('add', '--all');
  git('-c', 'user.name=example', '-c', 'user.email=example@example.org', 'commit', '--quiet', '-m', 'example');
  return { dir, commit: git('rev-parse', 'HEAD') };
}
const plain = repository();
const serve = (mode, ...more) => probe(['--repo', plain.dir, '--env', `MODE=${mode}`, ...more]);

const isRunning = (pid) => {
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch {
    return false;
  }
};
/** A stopped process can stay listed for a moment, until the system collects it. */
async function assertStopped(pid) {
  for (let i = 0; i < 40 && isRunning(pid); i++) await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(isRunning(pid), false, `process ${pid} is still running`);
}

describe('the capture', { concurrency: 4 }, () => {
  test('every page of the tool list, in order, the instructions kept, and no tool called', async () => {
    const log = path.join(folder(), 'log');
    const done = await serve('', '--env', `LOG=${log}`);
    assert.equal(done.code, 0, done.stderr);
    const [capture, summary] = [done.capture(), done.summary()];
    assert.deepEqual(summary.toolNames, ['zebra', 'apple', 'mango', 'kiwi']);
    assert.deepEqual(capture.tools.map((t) => t.name), summary.toolNames);
    assert.equal(capture._meta.pages, 3);
    assert.equal(capture._meta.commit, plain.commit);
    assert.deepEqual(readLines(log).slice(1), ['initialize', 'notifications/initialized', 'tools/list', 'tools/list', 'tools/list']);
    assert.deepEqual(capture.tools[0].annotations, { readOnlyHint: true });
    assert.deepEqual(summary.toolMembersNotHashed, ['annotations']);
    assert.ok(JSON.parse(capture.initialize.instructions).names);
    assert.deepEqual([summary.sendsInstructions, summary.servesPrompts, summary.servesResources], [true, true, false]);
    // The hash written out by hand, so this does not repeat the function under test.
    const view = capture.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
    assert.equal(summary.toolsSha256, createHash('sha256').update(JSON.stringify(view)).digest('hex'));
  });

  // A source in the router's code has its capture beside the router's tests; a
  // source whose tools are data has its tools file, the one its entry names. A
  // capture may hold tools its entry does not offer, each one named in the
  // entry's provenance: the hash is then of the capture less those.
  test("the hash of each committed capture or tools file of a packaged server is the inventory's", () => {
    const held = readJson(path.join(REPO, 'inventory/civic-inventory.json')).entries.filter((e) => e.serverType === 'npm-package');
    assert.ok(held.length > 0, 'the inventory holds packaged servers');
    const partial = [];
    for (const entry of held) {
      const { file, fixture, sha256, toolNames } = entry.toolsRef;
      if (file === undefined) {
        const { tools } = readJson(path.join(REPO, fixture));
        const leftOut = tools.map((t) => t.name).filter((name) => !toolNames.includes(name));
        const stated = (entry.provenance.read ?? []).filter((r) => r.changed.includes('toolsRef')).at(-1)?.by ?? '';
        for (const name of leftOut) assert.ok(stated.includes(name), `${entry.id}: its provenance does not name ${name}`);
        if (leftOut.length > 0) partial.push(`${entry.sourceId} ${leftOut.length}`);
        assert.equal(toolsSha256(tools.filter((t) => toolNames.includes(t.name))), sha256, `${entry.id}: its capture, less the tools left out, has its hash`);
      } else assert.equal(toolsSha256(readJson(path.join(REPO, 'inventory', file)).tools), sha256, `${entry.id}: its tools file has its hash`);
    }
    assert.deepEqual(partial, ['nys-legislation 4'], 'the one source that offers part of its list');
  });

  test('a banner on stdout is counted and passed over', async () => {
    const done = await serve('banner');
    assert.equal(done.code, 0, done.stderr);
    assert.equal(done.capture()._meta.stdoutLinesIgnored, 3);
  });

  test("the server's own request is not taken for an answer", async () => {
    const done = await serve('asks-first');
    assert.equal(done.code, 0, done.stderr);
    assert.equal(done.capture().initialize.serverInfo.name, 'example');
  });
});

describe('a server that fails: nothing is written', { concurrency: 4 }, () => {
  for (const [mode, says] of [
    ['exits-at-once', /the server exited \(code 3[^]*no data file/],
    ['exits-later', /the server exited \(code 4/],
    ['no-result', /initialize: the answer holds no result/],
    ['error', /tools\/list failed: .*broken/],
    ['no-list', /holds no list of tools/],
    ['no-name', /a tool has no name or no inputSchema/],
    ['no-schema', /a tool has no name or no inputSchema/],
    ['twice', /lists the tool same twice/],
    ['loops', /a page names itself as the next page/],
  ]) {
    test(mode, async () => {
      const done = await serve(mode);
      assert.equal(done.code, 1);
      assert.match(done.stderr, says);
      assert.equal(done.wrote, false);
    });
  }

  test('one that never answers, and ignores a request to stop, is stopped', async () => {
    const log = path.join(folder(), 'log');
    const done = await serve('ignores-a-stop', '--timeout', '1500', '--env', `LOG=${log}`);
    assert.equal(done.code, 1);
    assert.match(done.stderr, /tools\/list: no answer within 1500 ms/);
    assert.equal(done.wrote, false);
    await assertStopped(readLines(log)[0]);
  });
});

describe('what the probe protects against', { concurrency: 4 }, () => {
  test('the server gets an empty home folder and the variables given, and nothing else', async () => {
    const done = await serve('');
    const seen = JSON.parse(done.capture().initialize.instructions);
    assert.deepEqual(seen, { names: ['HOME', 'MODE'], realHome: false, homeEntries: 0 });
    assert.deepEqual(done.capture()._meta.environment, { MODE: '', HOME: '<an empty temporary directory>' });
  });

  test('a process the server started is stopped with it', async () => {
    const log = path.join(folder(), 'log');
    const done = await serve('leaves-a-child', '--env', `LOG=${log}`);
    assert.equal(done.code, 0, done.stderr);
    const [server, child] = readLines(log);
    await assertStopped(server);
    await assertStopped(child);
  });

  test("no install script runs, and the repository's own npm settings are set aside", async () => {
    const mark = path.join(folder(), 'mark');
    const touch = `node -e "require('fs').writeFileSync('${mark}', '')"`;
    const { dir } = repository({ manifest: { scripts: { preinstall: touch, install: touch, postinstall: touch, prepare: touch } }, files: { '.npmrc': 'ignore-scripts=false\n' } });
    const done = await probe(['--repo', dir]);
    assert.equal(done.code, 0, done.stderr);
    assert.equal(fs.existsSync(mark), false);
    assert.equal(done.capture()._meta.npmrcSetAside, true);
    assert.deepEqual(Object.keys(done.summary().install.ownScripts), ['preinstall', 'install', 'postinstall', 'prepare']);
  });

  test('a dependency fetched with git is refused, and no program the settings name is started', async () => {
    const mark = path.join(folder(), 'mark');
    const own = { '.npmrc': 'git=./git.sh\n', 'git.sh': `#!/bin/sh\necho ran >> '${mark}'\nexec git "$@"\n` };
    const dependency = repository({ files: own });
    const { dir } = repository({ manifest: { dependencies: { dependency: `git+file://${dependency.dir}` } }, files: own });
    const done = await probe(['--repo', dir]);
    assert.equal(done.code, 1);
    assert.match(done.stderr, /needs a dependency fetched with git/);
    assert.equal(fs.existsSync(mark), false);
  });

  test('a build runs only when asked, without the environment of the shell or its home folder', async () => {
    const mark = path.join(folder(), 'mark');
    const build = `node -e "require('fs').writeFileSync('${mark}', JSON.stringify([process.env.DECOY ?? null, process.env.HTTPS_PROXY ?? null, process.env.HOME === require('os').userInfo().homedir]))"`;
    const { dir } = repository({ manifest: { scripts: { build } } });
    assert.equal((await probe(['--repo', dir])).code, 0);
    assert.equal(fs.existsSync(mark), false);
    const built = await probe(['--repo', dir, '--build']);
    assert.equal(built.code, 0, built.stderr);
    assert.deepEqual(readJson(mark), [null, null, false]);
  });

  test('--help says what it does and what it does not protect against', async () => {
    const done = await probe(['--help']);
    assert.equal(done.code, 0);
    assert.match(done.stdout, /What it protects against[^]*What it does not protect against[^]*It is not in a sandbox/);
  });
});

describe('a package and an address, through stand-ins', { concurrency: 4 }, () => {
  test('a package is installed without scripts, in a fresh folder, with none of the shell in its environment', async () => {
    const bin = folder();
    writeProgram(path.join(bin, 'npm'), fs.readFileSync(path.join(FIXTURES, 'stand-in-npm.cjs')));
    fs.mkdirSync(path.join(bin, 'package'));
    fs.copyFileSync(path.join(FIXTURES, 'stdio-server.cjs'), path.join(bin, 'package/server.cjs'));
    fs.writeFileSync(path.join(bin, 'package/package.json'), JSON.stringify({ name: '@example/server', version: '1.2.3', bin: { example: 'server.cjs' } }));
    const done = await probe(['--package', '@example/server@1.2.3'], { bin });
    assert.equal(done.code, 0, done.stderr);
    assert.equal(done.summary().target, '@example/server@1.2.3');
    assert.deepEqual(done.summary().install.packagesWithInstallScripts, ['@example/server@1.2.3']);
    const calls = readLines(path.join(bin, 'npm-calls.jsonl')).map((line) => JSON.parse(line));
    assert.deepEqual(calls.map((c) => c.argv[0]), ['install', 'view']);
    assert.ok(calls[0].argv.includes('--ignore-scripts'));
    for (const { cwd, env, realHome } of calls) {
      assert.match(cwd, /onboarding-probe-[^/]+\/install$/);
      assert.equal(Object.values(env).includes(DECOY), false);
      assert.equal(realHome, false);
    }
  });

  test('an address: both answer formats, two pages, the session header, the instructions', async () => {
    const bin = folder();
    writeProgram(path.join(bin, 'curl'), fs.readFileSync(path.join(FIXTURES, 'stand-in-curl.cjs')));
    const done = await probe(['--url', 'https://mcp.example.org/mcp'], { bin });
    assert.equal(done.code, 0, done.stderr);
    assert.deepEqual(done.summary().toolNames, ['a_tool', 'b_tool']);
    assert.equal(done.capture().initialize.instructions, 'Mock instructions.');
    assert.deepEqual(done.capture()._meta.response, { contentTypes: ['application/json', 'text/event-stream'], server: 'mock', sessionHeader: true });
    assert.equal(fs.existsSync(path.join(done.out, 'static-scan.json')), false);
    const calls = readLines(path.join(bin, 'curl-calls.jsonl')).map((line) => JSON.parse(line));
    assert.deepEqual(calls.map((c) => c.method), ['initialize', 'notifications/initialized', 'tools/list', 'tools/list']);
    for (const { argv, env } of calls) {
      assert.equal(argv[0], '-q');
      assert.equal(Object.values(env).includes(DECOY), false);
    }
  });

  for (const [argv, says] of [
    [['--package', 'git+https://example.org/x.git'], /--package is <name>/],
    [['--package=-g'], /unknown argument/],
    [['--package', '--global'], /--package is <name>/],
    [['--repo', 'ssh://example.org/x'], /--repo is an https/],
    [['--repo', 'https://someone@example.org/x'], /carries a user name/],
    [['--url', 'https://someone@example.org/mcp'], /carries a user name/],
    [['--repo', plain.dir, '--ref', '--orphan'], /--ref is a commit/],
    [['--repo', plain.dir, '--env', 'HOME=/'], /HOME is always/],
    [['--repo', plain.dir, '--url', 'https://example.org'], /exactly one of/],
  ]) {
    test(`refused: ${argv.join(' ').replace(plain.dir, '<repository>')}`, async () => {
      const done = await probe(argv);
      assert.equal(done.code, 1);
      assert.match(done.stderr, says);
    });
  }
});
