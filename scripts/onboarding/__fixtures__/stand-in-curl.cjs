#!/usr/bin/env node
// A stand-in for curl, for the probe's address mode where no port can be bound and no MCP host is reachable.
// Answers as a Streamable HTTP server would: initialize as JSON with a session header (after a proxy's
// CONNECT block), notifications with 202, tools/list as an event stream in two pages, session required.
const fs = require('node:fs');
const argv = process.argv.slice(2);
const headerFile = argv[argv.indexOf('-D') + 1];
const sent = argv.filter((a, i) => argv[i - 1] === '-H');
const body = JSON.parse(fs.readFileSync(0, 'utf8'));
fs.appendFileSync(require('node:path').join(__dirname, 'curl-calls.jsonl'), `${JSON.stringify({ argv, env: process.env, method: body.method })}\n`);
const tools = [
  { name: 'a_tool', description: 'First.', inputSchema: { type: 'object', properties: { q: { type: 'string' } }, required: ['q'] }, annotations: { readOnlyHint: true } },
  { name: 'b_tool', description: 'Second.', inputSchema: { type: 'object', properties: {} } },
];
const proxy = 'HTTP/1.1 200 Connection established\r\n\r\n';
const out = (status, headers, text) => { fs.writeFileSync(headerFile, `${proxy}HTTP/1.1 ${status}\r\n${headers.join('\r\n')}\r\n\r\n`); process.stdout.write(text); };
if (body.method === 'initialize') out('200 OK', ['Content-Type: application/json', 'Mcp-Session-Id: mock-session', 'Server: mock'], JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { protocolVersion: '2025-06-18', serverInfo: { name: 'mock', version: '0' }, capabilities: { tools: {} }, instructions: 'Mock instructions.' } }));
else if (body.id === undefined) out('202 Accepted', [], '');
else if (!sent.includes('Mcp-Session-Id: mock-session') || !sent.includes('MCP-Protocol-Version: 2025-06-18')) out('400 Bad Request', ['Content-Type: text/plain'], 'no session');
else {
  const page = body.params && body.params.cursor === 'p2' ? { tools: [tools[1]] } : { tools: [tools[0]], nextCursor: 'p2' };
  out('200 OK', ['Content-Type: text/event-stream'], `event: message\r\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: body.id, result: page })}\r\n\r\n`);
}
