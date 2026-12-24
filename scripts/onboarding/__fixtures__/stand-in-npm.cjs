#!/usr/bin/env node
// A stand-in for npm, for the probe's package mode with no registry. It "installs" the folder `package`
// that lies beside it, answers `npm view`, and writes what each call was given to `npm-calls.jsonl`.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const argv = process.argv.slice(2);
fs.appendFileSync(path.join(__dirname, 'npm-calls.jsonl'), `${JSON.stringify({ argv, cwd: process.cwd(), env: process.env, realHome: os.homedir() === os.userInfo().homedir })}\n`);
const from = path.join(__dirname, 'package');
const { name, version } = JSON.parse(fs.readFileSync(path.join(from, 'package.json'), 'utf8'));
if (argv[0] === 'install') {
  fs.cpSync(from, path.join('node_modules', name), { recursive: true });
  fs.writeFileSync('package-lock.json', JSON.stringify({ packages: { '': {}, [`node_modules/${name}`]: { version, integrity: 'sha512-example', hasInstallScript: true } } }));
} else process.stdout.write(JSON.stringify({ version, gitHead: 'c'.repeat(40), 'dist.integrity': 'sha512-example', license: 'MIT' }));
