#!/usr/bin/env node
// A small MCP server over stdio for the probe's tests. MODE, from its environment, picks how it behaves.
// Its `instructions` text states the environment it was started with; LOG, when set, is a file that gets
// one line per request it receives, after a first line with its process id.
const fs = require('node:fs');
const os = require('node:os');
const { spawn } = require('node:child_process');
const mode = process.env.MODE || '';
const log = (line) => process.env.LOG && fs.appendFileSync(process.env.LOG, `${line}\n`);
const send = (message) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
const tool = (name) => ({ name, description: `The tool ${name}.`, inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } });
const pages = { first: { tools: [tool('zebra'), tool('apple')], nextCursor: 'second' }, second: { tools: [tool('mango')], nextCursor: 'third' }, third: { tools: [tool('kiwi')] } };

log(process.pid);
if (mode === 'exits-at-once') {
  process.stderr.write('no data file\n');
  process.exitCode = 3;
} else {
  if (mode === 'banner') process.stdout.write('Example server\nnull\n42\n');
  if (mode === 'ignores-a-stop') process.on('SIGTERM', () => {});
  if (mode === 'leaves-a-child') log(spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'inherit' }).pid);
  if (mode === 'ignores-a-stop') setInterval(() => {}, 1000);
  require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
    const { id, method, params } = JSON.parse(line);
    log(method);
    if (method === 'initialize') {
      const environment = { names: Object.keys(process.env).filter((n) => n !== '__CF_USER_TEXT_ENCODING').sort(), realHome: os.homedir() === os.userInfo().homedir, homeEntries: fs.readdirSync(os.homedir()).length };
      if (mode === 'asks-first') send({ id, method: 'ping' });
      send({ id, result: mode === 'no-result' ? null : { protocolVersion: params.protocolVersion, serverInfo: { name: 'example', version: '0.0.0' }, capabilities: { tools: {}, prompts: {} }, instructions: JSON.stringify(environment) } });
      if (mode === 'exits-later') process.exit(4);
    }
    if (method !== 'tools/list') return;
    if (mode === 'ignores-a-stop') return;
    if (mode === 'error') send({ id, error: { code: -32603, message: 'broken' } });
    else if (mode === 'no-list') send({ id, result: {} });
    else if (mode === 'no-name') send({ id, result: { tools: [{ description: 'no name', inputSchema: {} }] } });
    else if (mode === 'no-schema') send({ id, result: { tools: [{ name: 'bare' }] } });
    else if (mode === 'twice') send({ id, result: { tools: [tool('same'), tool('same')] } });
    else if (mode === 'loops') send({ id, result: { tools: [], nextCursor: 'again' } });
    else send({ id, result: pages[params.cursor || 'first'] });
  });
}
