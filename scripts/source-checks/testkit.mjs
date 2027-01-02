// Test helpers for the source checks: a tar packer, a stand-in for the npm
// registry, a stand-in for GitHub's issues API, and a run of each script with
// everything it prints captured. Nothing here opens a socket.

import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

export const NOW = '2027-01-01T13:17:00Z';
export const PACKAGE = '@example/test-mcp';
export const REPO = 'npstorey/civic-ai-tools';

// ── tar ─────────────────────────────────────────────────────────────────────

/** One tar entry: a header, and the body padded to 512 bytes. */
function tarEntry({ path, text = '', type = '0', link = '' }) {
  const body = Buffer.from(text);
  const h = Buffer.alloc(512);
  h.write(path, 0, 100);
  h.write('0000644\0', 100);
  h.write(body.length.toString(8).padStart(11, '0') + '\0', 124);
  h.write('        ', 148);
  h.write(type, 156);
  h.write(link, 157, 100);
  h.write('ustar\u000000', 257);
  h.write([...h].reduce((a, b) => a + b, 0).toString(8).padStart(6, '0') + '\0 ', 148);
  return Buffer.concat([h, body, Buffer.alloc((512 - (body.length % 512)) % 512)]);
}

export const packTar = (entries) => gzipSync(Buffer.concat([...entries.map(tarEntry), Buffer.alloc(1024)]));
export const integrityOf = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`;

const addressOf = (version) => `https://registry.npmjs.org/${PACKAGE}/-/test-mcp-${version}.tgz`;

// ── a package with two releases, 1.0.0 and 1.1.0 ────────────────────────────

export const entry = ({ date = '2026-12-20', title = 'A title', tags = 'MCP', version = '1.1.0', old, more = '' } = {}) =>
  [
    `## ${date}: ${title}`, '',
    ...(tags ? [`- **Tags:** ${tags}`] : []),
    `- **What changed:** Something. ${more}`,
    ...(old ? [`- **If you used the old numbers:** ${old}`] : []),
    ...(version ? [`- **MCP version:** [test-mcp ${version}](CHANGELOG.md#x)`] : []),
    '',
  ].join('\n');

export const CORRECTION = entry({ title: 'Wrong totals', tags: 'MCP, Correction', old: 'Ask again.' });
export const page = (...entries) => `# What's changed\n\nNewest first.\n\n${entries.join('\n')}`;

/** The registry's record and the newest tarball of a package, before a test changes them. */
export function examplePackage({ notes = page(CORRECTION), files, manifest = {} } = {}) {
  const release = (version) => ({
    version,
    license: 'MIT',
    engines: { node: '>=18' },
    gitHead: 'a'.repeat(40),
    scripts: { build: 'tsc' },
    _npmUser: { name: 'someone' },
    maintainers: [{ name: 'someone' }],
    dist: {
      integrity: 'sha512-AAAA',
      tarball: addressOf(version),
      attestations: { url: 'https://registry.npmjs.org/x' },
    },
  });
  const tarball = packTar(
    files ?? [
      { path: 'package/package.json', text: JSON.stringify({ name: PACKAGE, version: '1.1.0', scripts: { build: 'tsc' }, ...manifest }) },
      ...(notes === null ? [] : [{ path: 'package/WHATS-CHANGED.md', text: notes }]),
    ],
  );
  const record = {
    name: PACKAGE,
    maintainers: [{ name: 'someone' }],
    time: { '1.0.0': '2026-12-01T12:00:00.000Z', '1.1.0': '2026-12-20T12:00:00.000Z' },
    versions: { '1.0.0': release('1.0.0'), '1.1.0': release('1.1.0') },
  };
  record.versions['1.1.0'].dist.integrity = integrityOf(tarball);
  return { record, tarball, newest: record.versions['1.1.0'], pinned: record.versions['1.0.0'] };
}

/** Publish one more release, a copy of the newest with its own tarball; it becomes the newest. */
export function addRelease(pkg, version, { notes, files, time = '2026-12-25T12:00:00.000Z' } = {}) {
  const release = structuredClone(pkg.newest);
  release.dist.tarball = addressOf(version);
  if (notes !== undefined || files !== undefined) {
    pkg.tarball = examplePackage({ notes, files }).tarball;
    release.dist.integrity = integrityOf(pkg.tarball);
  }
  pkg.record.versions[version] = Object.assign(release, { version });
  pkg.record.time[version] = time;
  pkg.newest = release;
  return pkg;
}

/** An inventory with one npm package, and the tools fixture that gives its hash. */
export const inventoryOf = ({ alias = 'test_source', pkg = PACKAGE, version = '1.0.0', commit = 'a'.repeat(40), displayName = 'Test Source', fixture = true } = {}) =>
  JSON.stringify({
    entries: [
      { alias: 'a_remote_one', displayName: 'Remote', hostings: [{ kind: 'remote' }] },
      {
        alias, displayName,
        toolsRef: fixture ? { fixture: 'packages/civic-typed-router/src/__fixtures__/test-tools.json' } : { file: 'tools/test.json' },
        hostings: [{ kind: 'npm-package', package: pkg, version, commit }],
      },
    ],
  });
export const TOOLS_FIXTURE = JSON.stringify({ _meta: { package: PACKAGE, version: '1.0.0', integrity: 'sha512-AAAA' } });

// ── stand-ins ───────────────────────────────────────────────────────────────

/** The npm registry. `answers` can replace the reply for the record or the tarball. */
export function registry({ record, tarball }, answers = {}) {
  const calls = [];
  const fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const kind = String(url).endsWith('.tgz') ? 'tarball' : 'record';
    if (answers[kind]) return answers[kind]();
    return kind === 'tarball' ? new Response(tarball) : new Response(JSON.stringify(record));
  };
  return { fetch, calls };
}

/** GitHub's issues API, as far as report.mjs uses it. */
export function github({ issues = [], failOn } = {}) {
  const state = { issues, comments: [], calls: [] };
  const json = (value, status = 200) => new Response(JSON.stringify(value), { status });
  state.fetch = async (url, { method = 'GET', body, headers } = {}) => {
    const u = new URL(url);
    state.calls.push({ method, url: String(url), headers });
    if (u.host !== 'api.github.com') throw new Error(`unexpected host ${u.host}`);
    const path = u.pathname.replace(`/repos/${REPO}`, '');
    if (failOn?.(method, path)) return json({ message: 'no' }, 502);
    const data = body ? JSON.parse(body) : undefined;
    if (data?.body?.length > 65_536) return json({ message: 'body is too long' }, 422);
    if (method === 'GET' && path === '/issues') {
      if (u.searchParams.get('state') !== 'all') throw new Error('closed issues would be missed');
      const size = Number(u.searchParams.get('per_page'));
      const from = (Number(u.searchParams.get('page')) - 1) * size;
      return json(state.issues.slice(from, from + size));
    }
    if (method === 'POST' && path === '/issues') {
      const issue = { number: 900 + state.issues.length, state: 'open', user: BOT, ...data };
      state.issues.push(issue);
      return json(issue, 201);
    }
    const n = Number(path.match(/^\/issues\/(\d+)/)?.[1]);
    const issue = state.issues.find((i) => i.number === n);
    if (!issue) return json({ message: 'Not Found' }, 404);
    if (method === 'POST' && path.endsWith('/comments')) {
      state.comments.push({ issue: n, body: data.body });
      return json({ id: 1 }, 201);
    }
    if (method === 'PATCH') return json(Object.assign(issue, data));
    throw new Error(`unexpected call ${method} ${path}`);
  };
  return state;
}
export const BOT = { login: 'github-actions[bot]', type: 'Bot' };

// ── running the two scripts ─────────────────────────────────────────────────

/** Run a script's main() and keep everything it printed or wrote. */
async function capture(main, argv, env, { files, now = NOW, ...io }) {
  const out = { stdout: '', stderr: '', summary: '', written: undefined };
  out.code = await main(argv, env, {
    now: () => new Date(now),
    sleep: async () => {},
    readRepo: (path) => {
      if (!(path in files)) throw new Error(`no such file: ${path}`);
      return files[path];
    },
    stdout: (s) => { out.stdout += s; },
    stderr: (s) => { out.stderr += s; },
    writeFile: (_path, text) => { out.written = text; },
    appendFile: (_path, text) => { out.summary += text; },
    ...io,
  });
  return out;
}

export const repoFiles = ({ inventory = inventoryOf(), accepted = '[]' } = {}) => ({
  'inventory/civic-inventory.json': inventory,
  'scripts/source-checks/accepted.json': accepted,
  'packages/civic-typed-router/src/__fixtures__/test-tools.json': TOOLS_FIXTURE,
});

/** The read job. */
export const runVersions = (main, { fetch, inventory, accepted, site = inventoryOf(), argv = [], env = {}, now }) =>
  capture(main, ['--out', 'report.json', ...argv], env, {
    files: repoFiles({ inventory, accepted }), now, fetch, site: async () => site,
  });

/** The report job, given the JSON the read job wrote. */
export const runReport = (main, { json, fetch, inventory, accepted, argv = [], env = {}, now }) =>
  capture(main, argv, {
    GITHUB_ACTIONS: 'true', GITHUB_REPOSITORY: REPO, GITHUB_STEP_SUMMARY: 'summary.md', GH_TOKEN: 'test',
    REPORT: Buffer.from(json ?? '').toString('base64'), ...env,
  }, { files: repoFiles({ inventory, accepted }), now, fetch });
