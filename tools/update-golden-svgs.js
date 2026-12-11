// Rewrites tests/fixtures/sun-path-golden.json from the current renderer, keeping the same cases.
// Run only after checking that a change to the drawing is intended:  node tools/update-golden-svgs.js
import { readFileSync, writeFileSync } from 'node:fs';
import { readConfig, resolveInstant } from '../src/config.js';
import { renderSunPath } from '../src/sun-path/sun-path-view.js';

const fixturePath = new URL('../tests/fixtures/sun-path-golden.json', import.meta.url);
const cases = JSON.parse(readFileSync(fixturePath, 'utf8'));

for (const [name, entry] of Object.entries(cases)) {
  const config = readConfig(new URLSearchParams(entry.search), {});
  const svg = renderSunPath(config, resolveInstant(config, 0));
  console.log(`${svg === entry.svg ? 'unchanged' : 'updated  '} ${name}`);
  entry.svg = svg;
}
writeFileSync(fixturePath, JSON.stringify(cases, null, 1));
