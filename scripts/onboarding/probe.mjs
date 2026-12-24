#!/usr/bin/env node
// probe.mjs: capture an MCP server's tool list and its hash. `--help` prints what it does, what it
// writes, and what it does and does not protect against.
//
// One script for the three ways a server is reached (an npm package, a repository, a hosted address).
// Its method is that of the router's `pin-*-tools.mjs` scripts, which stay as they are.
//
// The hash is the router's own `toolsSha256`, imported from the package `npm ci` builds. No other
// dependency: Node's standard library, `npm`, `git` and `curl`.

import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toolsSha256 as routerToolsSha256 } from '@typedstandards/civic-typed-router';

const SCRIPT_FILE = fileURLToPath(import.meta.url);
const PROTOCOL_VERSION = '2025-06-18';
const CLIENT_INFO = { name: 'onboarding-probe', version: '1' };
const REQUESTS = ['initialize', 'notifications/initialized', 'tools/list'];
const MAX_BYTES = 64 * 1024 * 1024;
const INSTALL_TIMEOUT_MS = 10 * 60_000;
const STOP_GRACE_MS = 2000;

const HELP = `Capture an MCP server's tool list and its hash. No tool is called.

  node scripts/onboarding/probe.mjs --package <name>[@<version>] --out <dir>
      an npm package, started over stdio
  node scripts/onboarding/probe.mjs --repo <address> [--ref <commit|tag|branch>] --out <dir>
      a Node repository (an https:// address or a local path), started over stdio
  node scripts/onboarding/probe.mjs --url <address> --out <dir>
      a hosted server, reached over Streamable HTTP; nothing is installed or started

Options
  --out <dir>              where the files are written (created; required)
  --capture-date <date>    YYYY-MM-DD; default today's UTC date
  --env NAME=VALUE         a variable for the server. Repeatable. Never a secret: the name and the
                           value are written to the capture
  --bin <name>             which command to start, when the package declares more than one
  --build                  with --repo: run its \`npm run build\` after the install. This runs the
                           repository's own scripts; off by default
  --header 'Name: value'   with --url. Repeatable. Never a secret: it is on curl's command line
  --timeout <ms>           the longest wait for one answer; default 60000
  --keep                   keep the temporary folder and print its path

What it writes
  capture.json      the server's own answers: \`initialize\`, with any \`instructions\` text, and the
                    tools as listed
  summary.json      the tool names in order, the tools' hash, and what the install showed
  static-scan.json  not with --url: variable names, host names and file-writing calls found in the
                    code, each with a file and a line. Leads to read, not findings

What it protects against
  - Install scripts. Packages are installed with \`npm install --ignore-scripts\` into a fresh
    temporary folder, never inside a repository of yours. A dependency that npm would fetch with
    git is refused, and a repository's own .npmrc is set aside, because either can start a
    program during an install.
  - Your credentials in the environment. npm, git and curl get PATH, the proxy and certificate
    settings, and an empty temporary home folder, so they read none of your npm, git or curl
    settings. A build gets PATH and the empty home folder. The server gets an empty home folder
    and the variables given with --env, and nothing else.
  - A server that hangs or stays. Each answer has a time limit, and the server and the processes it
    started are stopped before the temporary folder is removed.

What it does not protect against
  - The server is a program that runs as you. It is not in a sandbox. It can read and write any file
    you can, by its full path, and it can use the network. An empty home folder keeps ordinary code
    away from your real one; it does not stop code that looks for it.
  - A process that detaches itself from the server's process group is not stopped.
  - --build runs the repository's scripts with the same reach.
  - A clean capture says nothing about what a tool does when it is called.
  Probe a server you have reason to trust, or run the probe on a machine or in a container that
  holds nothing you need to protect.
`;

// --- Arguments ----------------------------------------------------------------------------

function parseArgs(argv) {
  const args = { env: {}, headers: [], timeout: 60_000 };
  if (argv.includes('--help') || argv.includes('-h')) return { help: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === '--package') args.package = next();
    else if (a === '--url') args.url = next();
    else if (a === '--repo') args.repo = next();
    else if (a === '--ref') args.ref = next();
    else if (a === '--out') args.out = next();
    else if (a === '--capture-date') args.captureDate = next();
    else if (a === '--bin') args.bin = next();
    else if (a === '--build') args.build = true;
    else if (a === '--keep') args.keep = true;
    else if (a === '--timeout') args.timeout = Number(next());
    else if (a === '--header') args.headers.push(next());
    else if (a === '--env') {
      const pair = next();
      const eq = pair.indexOf('=');
      if (eq < 1) throw new Error('--env takes NAME=VALUE');
      if (pair.slice(0, eq) === 'HOME') throw new Error('HOME is always an empty temporary folder');
      args.env[pair.slice(0, eq)] = pair.slice(eq + 1);
    } else throw new Error(`unknown argument ${a}`);
  }
  const modes = ['package', 'url', 'repo'].filter((m) => args[m] !== undefined);
  if (modes.length !== 1) throw new Error('give exactly one of --package, --url, --repo');
  args.mode = modes[0];
  if (!args.out) throw new Error('--out <dir> is required');
  if (!Number.isFinite(args.timeout) || args.timeout <= 0) throw new Error('--timeout is a number of milliseconds');
  args.captureDate ??= new Date().toISOString().split('T')[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(args.captureDate)) throw new Error('--capture-date is YYYY-MM-DD');
  if (args.mode === 'url' && !/^https?:\/\//.test(args.url)) throw new Error('--url is an http(s) address');
  if (args.mode === 'url' && new URL(args.url).username) throw new Error('--url carries a user name; the address is written to the capture');
  // A package by name and version only: npm would also take an address, a folder or a flag here.
  if (args.mode === 'package' && !/^(@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*(@[\w.+~^-]+)?$/i.test(args.package)) throw new Error('--package is <name> or <name>@<version>');
  if (args.mode === 'repo' && !/^(https:\/\/|file:\/\/|\/|\.{1,2}\/)/.test(args.repo)) throw new Error('--repo is an https:// address or a local path');
  if (args.mode === 'repo' && /^https:\/\/[^/]*@/.test(args.repo)) throw new Error('--repo carries a user name; the address is written to the capture');
  if (args.ref !== undefined && !/^[A-Za-z0-9][\w./-]*$/.test(args.ref)) throw new Error('--ref is a commit, a tag or a branch');
  if (args.mode === 'url' && Object.keys(args.env).length) throw new Error('--env goes with --package and --repo');
  if (args.mode !== 'url' && args.headers.length) throw new Error('--header goes with --url');
  if (args.mode !== 'repo' && (args.ref || args.build)) throw new Error('--ref and --build go with --repo');
  for (const h of args.headers) if (!/^[A-Za-z0-9-]+:\s?.+$/.test(h)) throw new Error("--header takes 'Name: value'");
  return args;
}

// --- Small helpers ------------------------------------------------------------------------

/** Run a command to its end. `env` is required, so that no call inherits this shell's. */
function run(command, argv, { env, cwd }) {
  return execFileSync(command, argv, { env, cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: MAX_BYTES, timeout: INSTALL_TIMEOUT_MS });
}

const FETCH_VARIABLES = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy', 'SSL_CERT_FILE', 'SSL_CERT_DIR', 'NODE_EXTRA_CA_CERTS', 'CURL_CA_BUNDLE', 'GIT_SSL_CAINFO'];

/** What each program this script starts is given. None of the three is this shell's environment. */
function environments(args, tmp) {
  const folder = (name) => {
    const dir = path.join(tmp, name);
    fs.mkdirSync(dir);
    return dir;
  };
  const toolHome = folder('tool-home');
  const base = { PATH: process.env.PATH ?? '', HOME: toolHome, TMPDIR: folder('tool-tmp') };
  const fetch = {
    ...base,
    ...Object.fromEntries(FETCH_VARIABLES.filter((name) => process.env[name] !== undefined).map((name) => [name, process.env[name]])),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
    GIT_ALLOW_PROTOCOL: 'https:file',
    npm_config_globalconfig: path.join(toolHome, 'no-global-npmrc'),
    npm_config_update_notifier: 'false',
    npm_config_ignore_scripts: 'true',
    // A git dependency's own .npmrc can name the `git` npm runs, and that program runs under
    // --ignore-scripts too. No program is at this path, so npm fetches nothing with git.
    npm_config_git: path.join(toolHome, 'git-dependencies-are-refused'),
  };
  return { fetch, build: base, server: { ...args.env, HOME: folder('home') } };
}

/** `npm install` without scripts, with a refused git dependency named as such. */
function npmInstall(argv, cwd, env) {
  try {
    run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', ...argv], { cwd, env });
  } catch (error) {
    if (String(error.message).includes('git-dependencies-are-refused')) throw new Error('the install needs a dependency fetched with git, which this probe refuses (see --help)');
    throw error;
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

/** The function-tool view the router hashes: `inputSchema` becomes `parameters`, unchanged. */
function functionTools(tools) {
  return tools.map((tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } }));
}

/** The router's `toolsSha256`, over the tools as a server lists them. */
export function toolsSha256(tools) {
  return routerToolsSha256(functionTools(tools));
}

/** Members of a listed tool beyond the three the function-tool view keeps. */
function extraToolMembers(tools) {
  const extra = new Set();
  for (const tool of tools) for (const key of Object.keys(tool)) if (!['name', 'description', 'inputSchema'].includes(key)) extra.add(key);
  return [...extra].sort();
}

// --- A stdio session ----------------------------------------------------------------------

/** Stops the running server, if one is running. Set while a stdio session is open. */
let stopServer = null;

/** Start `command` in a process group of its own and return a client that sends one request at a time. */
function stdioClient(command, argv, cwd, env, timeoutMs) {
  const child = spawn(command, argv, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], detached: true });
  const pending = new Map();
  let nextId = 1;
  let buffered = '';
  let stderr = '';
  let ignoredLines = 0;
  let ended = null; // why no more answers can come
  const failAll = (error) => {
    ended ??= error;
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    pending.clear();
  };
  const signalGroup = (signal) => {
    try {
      if (child.pid) process.kill(-child.pid, signal);
    } catch {
      // the group has already gone
    }
  };
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => {
    stderr = (stderr + chunk).slice(-8000);
  });
  child.stdin.on('error', () => {}); // a server that has gone; its exit is reported below
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffered += chunk;
    let newline;
    while ((newline = buffered.indexOf('\n')) >= 0) {
      const line = buffered.slice(0, newline).trim();
      buffered = buffered.slice(newline + 1);
      if (!line) continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        message = null;
      }
      if (message === null || typeof message !== 'object') {
        ignoredLines++; // a server that prints a banner on stdout
        continue;
      }
      if (message.method !== undefined) continue; // the server's own request or notification, not an answer
      const waiter = pending.get(message.id);
      if (!waiter) continue;
      pending.delete(message.id);
      clearTimeout(waiter.timer);
      if (message.error) waiter.reject(new Error(`${waiter.method} failed: ${JSON.stringify(message.error)}`));
      else waiter.resolve(message.result);
    }
    if (buffered.length > MAX_BYTES) {
      failAll(new Error(`the server sent a line longer than ${MAX_BYTES} characters`));
      signalGroup('SIGKILL');
    }
  });
  child.on('error', (error) => failAll(error));
  const exited = new Promise((resolve) => {
    child.on('error', resolve);
    child.on('exit', resolve);
  });
  child.on('exit', (code, signal) => {
    // What the server wrote last is read before the exit is reported; a process it left behind can
    // hold its output open, so the wait is short.
    const report = () => failAll(new Error(`the server exited (code ${code}, signal ${signal}) before answering; stderr, last lines:\n${stderr}`));
    const timer = setTimeout(report, 250);
    child.on('close', () => {
      clearTimeout(timer);
      report();
    });
  });
  const write = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  stopServer = () => signalGroup('SIGKILL');
  return {
    request(method, params) {
      if (ended) return Promise.reject(ended);
      const id = nextId++;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${method}: no answer within ${timeoutMs} ms; stderr, last lines:\n${stderr}`));
        }, timeoutMs);
        pending.set(id, { resolve, reject, timer, method });
        write({ id, method, params });
      });
    },
    notify(method) {
      write({ method });
    },
    /** Ask the server to stop, wait, then stop whatever is left of its process group. */
    async close() {
      child.stdin.end();
      signalGroup('SIGTERM');
      let timer;
      await Promise.race([exited, new Promise((resolve) => (timer = setTimeout(resolve, STOP_GRACE_MS)))]);
      clearTimeout(timer);
      signalGroup('SIGKILL');
      await exited;
      child.stdout.destroy();
      child.stderr.destroy();
      stopServer = null;
    },
    ignoredLines: () => ignoredLines,
  };
}

// --- A Streamable HTTP session, through curl ----------------------------------------------

/** One POST. Returns the JSON-RPC message answering `id` (or null for a notification) and
 *  the session header, if the server set one. */
function httpPost(url, headers, body, timeoutMs, tmp, env) {
  const headerFile = path.join(tmp, 'response-headers.txt');
  // -q first: curl reads no settings file. -g: the address is taken as written.
  const argv = ['-q', '-g', '-sS', '--compressed', '-m', String(Math.ceil(timeoutMs / 1000)), '-D', headerFile, '-X', 'POST', '-H', 'Content-Type: application/json', '-H', 'Accept: application/json, text/event-stream'];
  for (const h of headers) argv.push('-H', h);
  argv.push('--data-binary', '@-', url);
  const text = execFileSync('curl', argv, { env, input: JSON.stringify(body), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  const rawHeaders = fs.existsSync(headerFile) ? fs.readFileSync(headerFile, 'utf8') : '';
  // With a proxy in the path the file holds more than one header block; the last is the server's.
  const blocks = rawHeaders.split(/\r?\n\r?\n/).filter((b) => b.trim());
  const last = blocks.at(-1) ?? '';
  const status = Number((last.match(/^HTTP\/[\d.]+ (\d{3})/) ?? [])[1]);
  const header = (name) => (last.match(new RegExp(`^${name}:\\s*(.+)$`, 'im')) ?? [])[1]?.trim();
  if (body.id === undefined) {
    if (status >= 400) throw new Error(`${body.method}: HTTP ${status}: ${text.slice(0, 300)}`);
    return { message: null, sessionId: header('mcp-session-id'), status };
  }
  if (!(status >= 200 && status < 300)) throw new Error(`${body.method}: HTTP ${status}: ${text.slice(0, 300)}`);
  const contentType = header('content-type') ?? '';
  let message;
  if (contentType.includes('text/event-stream')) {
    for (const event of text.split(/\r?\n\r?\n/)) {
      const data = event.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n');
      if (!data) continue;
      let parsed;
      try {
        parsed = JSON.parse(data);
      } catch {
        continue;
      }
      if (parsed.id === body.id) message = parsed;
    }
  } else {
    message = JSON.parse(text);
  }
  if (!message) throw new Error(`${body.method}: no JSON-RPC answer in the response (content type ${contentType || 'not stated'})`);
  if (message.error) throw new Error(`${body.method} failed: ${JSON.stringify(message.error)}`);
  return { message, sessionId: header('mcp-session-id'), status, contentType, server: header('server') ?? null };
}

function httpClient(url, extraHeaders, timeoutMs, tmp, env) {
  let sessionId;
  let negotiated;
  let nextId = 1;
  const seen = { contentTypes: new Set(), server: null, sessionHeader: false };
  const headers = () => [...extraHeaders, ...(sessionId ? [`Mcp-Session-Id: ${sessionId}`] : []), ...(negotiated ? [`MCP-Protocol-Version: ${negotiated}`] : [])];
  return {
    async request(method, params) {
      const out = httpPost(url, headers(), { jsonrpc: '2.0', id: nextId++, method, params }, timeoutMs, tmp, env);
      if (out.sessionId) {
        sessionId = out.sessionId;
        seen.sessionHeader = true;
      }
      if (out.contentType) seen.contentTypes.add(out.contentType.split(';')[0]);
      if (out.server) seen.server = out.server;
      if (method === 'initialize') negotiated = out.message.result?.protocolVersion;
      return out.message.result;
    },
    notify(method) {
      httpPost(url, headers(), { jsonrpc: '2.0', method }, timeoutMs, tmp, env);
    },
    close() {},
    seen: () => ({ contentTypes: [...seen.contentTypes].sort(), server: seen.server, sessionHeader: seen.sessionHeader }),
  };
}

// --- The session every mode runs ----------------------------------------------------------

async function listTools(client) {
  const initialize = await client.request('initialize', { protocolVersion: PROTOCOL_VERSION, capabilities: {}, clientInfo: CLIENT_INFO });
  if (initialize === null || typeof initialize !== 'object') throw new Error('initialize: the answer holds no result');
  client.notify('notifications/initialized');
  const tools = [];
  let cursor;
  let pages = 0;
  do {
    const page = await client.request('tools/list', cursor === undefined ? {} : { cursor });
    // A list that is absent is not an empty list: it would be recorded as a server with no tools.
    if (!Array.isArray(page?.tools)) throw new Error('tools/list: the answer holds no list of tools');
    for (const tool of page.tools) {
      if (typeof tool?.name !== 'string' || !tool.name || tool.inputSchema === null || typeof tool.inputSchema !== 'object') throw new Error(`tools/list: a tool has no name or no inputSchema: ${String(JSON.stringify(tool)).slice(0, 200)}`);
    }
    tools.push(...page.tools);
    if (page.nextCursor && page.nextCursor === cursor) throw new Error('tools/list: a page names itself as the next page');
    cursor = page.nextCursor;
    pages++;
    if (pages > 50) throw new Error('tools/list returned more than 50 pages');
  } while (cursor !== undefined && cursor !== null && cursor !== '');
  return { initialize, tools, pages };
}

// --- What an install shows -----------------------------------------------------------------

/** Packages in the lockfile npm marks as having an install script. With
 *  `--ignore-scripts` none ran; a package listed here may need one to work. */
function installScripts(root) {
  const lockFile = path.join(root, 'package-lock.json');
  if (!fs.existsSync(lockFile)) return null;
  const lock = readJson(lockFile);
  return Object.entries(lock.packages ?? {})
    .filter(([, p]) => p.hasInstallScript)
    .map(([name, p]) => `${name.replace(/^.*node_modules\//, '')}@${p.version}`)
    .sort();
}

function directorySize(dir, skip = new Set(['node_modules', '.git'])) {
  let bytes = 0;
  let files = 0;
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const full = path.join(d, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        bytes += fs.statSync(full).size;
        files++;
      }
    }
  };
  walk(dir);
  return { bytes, files };
}

const CODE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts']);
const SCAN_PATTERNS = [
  { key: 'environment', regex: /process\.env(?:\.([A-Za-z_][A-Za-z0-9_]*)|\[\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]\s*\])/g, value: (m) => m[1] ?? m[2] },
  { key: 'hosts', regex: /https?:\/\/([A-Za-z0-9.-]+\.[A-Za-z]{2,})(?::\d+)?/g, value: (m) => m[1].toLowerCase() },
  { key: 'writes', regex: /\b(writeFileSync|writeFile|appendFileSync|appendFile|mkdirSync|mkdir|createWriteStream|homedir|tmpdir)\s*\(/g, value: (m) => m[1] },
  { key: 'processes', regex: /\b(child_process|execFileSync|execSync|spawnSync|spawn|exec|fork)\b(?=\s*\(|['"])/g, value: (m) => m[1] },
  { key: 'native', regex: /\b(better-sqlite3|sqlite3|node:sqlite|duckdb|\.node['"])/g, value: (m) => m[1] },
];

/** Leads for the posture read, from the package's own code (never its dependencies):
 *  for each pattern, each distinct value with up to five places it appears. */
function staticScan(dir) {
  const found = Object.fromEntries(SCAN_PATTERNS.map((p) => [p.key, new Map()]));
  let scanned = 0;
  let skippedLarge = 0;
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      const full = path.join(d, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.isFile() || !CODE_EXTENSIONS.has(path.extname(entry.name))) continue;
      if (fs.statSync(full).size > 4 * 1024 * 1024) {
        skippedLarge++;
        continue;
      }
      scanned++;
      const relative = path.relative(dir, full);
      const lines = fs.readFileSync(full, 'utf8').split('\n');
      lines.forEach((line, index) => {
        if (line.length > 20_000) return; // a minified or data line
        for (const pattern of SCAN_PATTERNS) {
          for (const match of line.matchAll(pattern.regex)) {
            const value = pattern.value(match);
            const places = found[pattern.key].get(value) ?? [];
            if (places.length < 5) places.push(`${relative}:${index + 1}`);
            found[pattern.key].set(value, places);
          }
        }
      });
    }
  };
  walk(dir);
  const out = { note: 'Leads for the posture read: text matches in the package\'s own code. A match is not a finding; a line that reads a variable or names a host may never run.', filesScanned: scanned, filesSkippedOver4MB: skippedLarge };
  for (const pattern of SCAN_PATTERNS) out[pattern.key] = Object.fromEntries([...found[pattern.key].entries()].sort(([a], [b]) => (a < b ? -1 : 1)));
  return out;
}

function pickBin(manifest, wanted) {
  const bins = typeof manifest.bin === 'string' ? { [manifest.name]: manifest.bin } : (manifest.bin ?? {});
  const names = Object.keys(bins);
  if (wanted) {
    if (!bins[wanted]) throw new Error(`no bin named ${wanted}; the package declares ${names.join(', ') || 'none'}`);
    return { bins, name: wanted, file: bins[wanted] };
  }
  if (names.length !== 1) throw new Error(`the package declares ${names.length} bins (${names.join(', ') || 'none'}); name one with --bin`);
  return { bins, name: names[0], file: bins[names[0]] };
}

/** What the capture states of the server's environment: the names and values given, and HOME by
 *  description, never a path. */
function statedEnvironment(args) {
  return { ...args.env, HOME: '<an empty temporary directory>' };
}

// --- The three modes -----------------------------------------------------------------------

async function probePackage(args, tmp, env) {
  const at = args.package.lastIndexOf('@');
  const name = at > 0 ? args.package.slice(0, at) : args.package;
  const wantedVersion = at > 0 ? args.package.slice(at + 1) : 'latest';
  const root = path.join(tmp, 'install');
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'package.json'), `${JSON.stringify({ private: true }, null, 2)}\n`);
  npmInstall(['--save-exact', `${name}@${wantedVersion}`], root, env.fetch);
  const packageDir = path.join(root, 'node_modules', ...name.split('/'));
  const manifest = readJson(path.join(packageDir, 'package.json'));
  const view = JSON.parse(run('npm', ['view', `${name}@${manifest.version}`, 'version', 'gitHead', 'dist.integrity', 'license', '--json'], { cwd: root, env: env.fetch }));
  const locked = readJson(path.join(root, 'package-lock.json')).packages[`node_modules/${name}`];
  if (locked.integrity !== view['dist.integrity']) throw new Error("the installed tarball is not the registry's");
  const bin = pickBin(manifest, args.bin);
  const client = stdioClient(process.execPath, [path.join(packageDir, bin.file)], root, env.server, args.timeout);
  let listed;
  try {
    listed = await listTools(client);
  } finally {
    await client.close();
  }
  const dependencies = Object.keys(manifest.dependencies ?? {}).sort();
  const resolved = {};
  for (const dep of dependencies) {
    for (const dir of [path.join(packageDir, 'node_modules', dep), path.join(root, 'node_modules', dep)]) {
      const file = path.join(dir, 'package.json');
      if (fs.existsSync(file)) {
        resolved[dep] = readJson(file).version;
        break;
      }
    }
  }
  return {
    listed,
    meta: {
      mode: 'package',
      package: name,
      version: manifest.version,
      requested: wantedVersion,
      gitHead: view.gitHead ?? null,
      integrity: locked.integrity,
      license: view.license ?? manifest.license ?? null,
      repository: manifest.repository?.url ?? manifest.repository ?? null,
      bin: bin.file,
      resolved,
      install: 'npm install --ignore-scripts into a fresh directory under the OS temporary directory; the server started over stdio',
      environment: statedEnvironment(args),
      stdoutLinesIgnored: client.ignoredLines(),
    },
    install: {
      bins: bin.bins,
      engines: manifest.engines ?? null,
      ownScripts: Object.fromEntries(Object.entries(manifest.scripts ?? {}).filter(([k]) => ['preinstall', 'install', 'postinstall', 'prepare'].includes(k))),
      packagesWithInstallScripts: installScripts(root),
      packageSize: directorySize(packageDir),
      installedPackages: Object.keys(readJson(path.join(root, 'package-lock.json')).packages ?? {}).filter((k) => k).length,
    },
    scan: staticScan(packageDir),
  };
}

async function probeRepo(args, tmp, env) {
  const root = path.join(tmp, 'repo');
  const address = args.repo.startsWith('.') ? path.resolve(args.repo) : args.repo;
  run('git', ['clone', '--quiet', '--', address, root], { env: env.fetch });
  if (args.ref) run('git', ['-C', root, 'checkout', '--quiet', args.ref], { env: env.fetch });
  const commit = run('git', ['-C', root, 'rev-parse', 'HEAD'], { env: env.fetch }).trim();
  const manifestFile = path.join(root, 'package.json');
  if (!fs.existsSync(manifestFile)) throw new Error('the repository has no package.json at its root: this probe starts Node servers only');
  const manifest = readJson(manifestFile);
  // A project's .npmrc can name the programs npm runs, and npm fills ${NAME} in it from the environment.
  const npmrc = path.join(root, '.npmrc');
  const npmrcSetAside = fs.lstatSync(npmrc, { throwIfNoEntry: false }) !== undefined;
  fs.rmSync(npmrc, { recursive: true, force: true });
  npmInstall([], root, env.fetch);
  if (args.build) run('npm', ['run', 'build'], { cwd: root, env: env.build });
  const bin = pickBin(manifest, args.bin);
  if (!fs.existsSync(path.join(root, bin.file))) {
    throw new Error(`the bin ${bin.file} does not exist after the install: the repository needs a build (re-run with --build, which runs its scripts)`);
  }
  const client = stdioClient(process.execPath, [path.join(root, bin.file)], root, env.server, args.timeout);
  let listed;
  try {
    listed = await listTools(client);
  } finally {
    await client.close();
  }
  return {
    listed,
    meta: {
      mode: 'repo',
      repository: args.repo,
      ref: args.ref ?? null,
      commit,
      package: manifest.name ?? null,
      version: manifest.version ?? null,
      license: manifest.license ?? null,
      bin: bin.file,
      built: Boolean(args.build),
      npmrcSetAside,
      install: `git clone, then npm install --ignore-scripts in the clone${args.build ? ', then npm run build' : ''}; the server started over stdio`,
      environment: statedEnvironment(args),
      stdoutLinesIgnored: client.ignoredLines(),
    },
    install: {
      bins: bin.bins,
      engines: manifest.engines ?? null,
      ownScripts: Object.fromEntries(Object.entries(manifest.scripts ?? {}).filter(([k]) => ['preinstall', 'install', 'postinstall', 'prepare'].includes(k))),
      packagesWithInstallScripts: installScripts(root),
      packageSize: directorySize(root),
    },
    scan: staticScan(root),
  };
}

async function probeUrl(args, tmp, env) {
  const client = httpClient(args.url, args.headers, args.timeout, tmp, env.fetch);
  const listed = await listTools(client);
  return {
    listed,
    meta: {
      mode: 'url',
      address: args.url,
      transport: 'Streamable HTTP, one POST per message, through curl',
      headersSent: args.headers.map((h) => h.split(':')[0]),
      response: client.seen(),
    },
    install: null,
    scan: null,
  };
}

// --- Main ----------------------------------------------------------------------------------

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(HELP);
    return;
  }
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'onboarding-probe-')));
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      stopServer?.();
      if (!args.keep) fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
      process.exit(1);
    });
  }
  try {
    const env = environments(args, tmp);
    const result = args.mode === 'package' ? await probePackage(args, tmp, env) : args.mode === 'repo' ? await probeRepo(args, tmp, env) : await probeUrl(args, tmp, env);
    const { initialize, tools, pages } = result.listed;
    const names = tools.map((t) => t.name);
    const duplicate = names.find((n, i) => names.indexOf(n) !== i);
    if (duplicate) throw new Error(`the server lists the tool ${duplicate} twice`);

    const capture = {
      _meta: {
        description: "An MCP server's tool schemas, as its tools/list returned them. Written by the onboarding probe.",
        ...result.meta,
        script: { name: path.basename(SCRIPT_FILE), sha256: sha256(fs.readFileSync(SCRIPT_FILE)) },
        captureDate: args.captureDate,
        node: process.version,
        requests: REQUESTS,
        pages,
      },
      initialize: {
        requestedProtocolVersion: PROTOCOL_VERSION,
        protocolVersion: initialize.protocolVersion ?? null,
        serverInfo: initialize.serverInfo ?? null,
        capabilities: initialize.capabilities ?? null,
        instructions: initialize.instructions ?? null,
      },
      tools,
    };
    const summary = {
      target: result.meta.mode === 'package' ? `${result.meta.package}@${result.meta.version}` : result.meta.mode === 'repo' ? `${result.meta.repository}@${result.meta.commit}` : result.meta.address,
      captureDate: args.captureDate,
      toolCount: tools.length,
      toolNames: names,
      toolsSha256: toolsSha256(tools),
      hashDefinition: "SHA-256 of JSON.stringify of the tools as { type: 'function', function: { name, description, parameters: inputSchema } }, in the order listed (the router's toolsSha256)",
      toolMembersNotHashed: extraToolMembers(tools),
      toolsWithoutDescription: tools.filter((t) => typeof t.description !== 'string' || t.description === '').map((t) => t.name),
      sendsInstructions: typeof initialize.instructions === 'string' && initialize.instructions.length > 0,
      servesPrompts: Boolean(initialize.capabilities?.prompts),
      servesResources: Boolean(initialize.capabilities?.resources),
      install: result.install,
    };

    fs.mkdirSync(args.out, { recursive: true });
    fs.writeFileSync(path.join(args.out, 'capture.json'), `${JSON.stringify(capture, null, 2)}\n`);
    fs.writeFileSync(path.join(args.out, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
    if (result.scan) fs.writeFileSync(path.join(args.out, 'static-scan.json'), `${JSON.stringify(result.scan, null, 2)}\n`);
    process.stdout.write(`${summary.target}: ${summary.toolCount} tools, toolsSha256 ${summary.toolsSha256}\nwrote ${path.join(args.out, 'capture.json')}, summary.json${result.scan ? ', static-scan.json' : ''}\n`);
    if (args.keep) process.stdout.write(`kept ${tmp}\n`);
  } finally {
    if (!args.keep) fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === SCRIPT_FILE) {
  main().catch((error) => {
    process.stderr.write(`probe: ${error.message}\n`);
    process.exitCode = 1;
  });
}
