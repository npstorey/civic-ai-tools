// The repository's tools files, parsed, under the path an inventory entry
// names each by (`toolsRef.file`): what a test that loads
// `inventory/civic-inventory.json` passes to `civicKinds({ toolsFiles })`, so
// a source added as data edits no test. None while `inventory/tools/` is not
// there. The hub's `check:inventory` holds the directory to the entries.

import { existsSync, readdirSync, readFileSync } from 'node:fs';

const DIRECTORY = new URL('../../../../inventory/tools/', import.meta.url);

export const REPOSITORY_TOOLS_FILES = Object.freeze(
  Object.fromEntries(
    (existsSync(DIRECTORY) ? readdirSync(DIRECTORY) : [])
      .filter((name) => name.endsWith('.json'))
      .map((name) => [`tools/${name}`, JSON.parse(readFileSync(new URL(name, DIRECTORY), 'utf8'))]),
  ),
);
