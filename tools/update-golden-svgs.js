// Rewrites the reference SVGs in tests/fixtures/ from the current renderers, keeping the same cases.
// Run only after checking that a change to the drawing is intended:  node tools/update-golden-svgs.js
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { readConfig, resolveInstant } from '../src/config.js';
import { renderSunPath } from '../src/sun-path/sun-path-view.js';
import { renderSolarSystem } from '../src/solar-system/solar-system-view.js';

/** Each fixture file, its renderer, and the cases to create when the file is new. */
const FIXTURES = [
  { file: 'sun-path-golden.json', render: renderSunPath, initialCases: {} },
  {
    file: 'solar-system-golden.json',
    render: renderSolarSystem,
    initialCases: {
      'python-preview-instant': { search: '?view=solar-system&tz=UTC&t=2026-11-17T16:15Z' },
      'singapore-device-palette': { search: '?view=solar-system&palette=device&t=2030-03-01T21:00' },
      'moons-on': { search: '?view=solar-system&moons=1&t=2027-01-01T08:00' },
    },
  },
];

for (const { file, render, initialCases } of FIXTURES) {
  const path = new URL(`../tests/fixtures/${file}`, import.meta.url);
  const cases = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : initialCases;
  for (const [name, entry] of Object.entries(cases)) {
    const config = readConfig(new URLSearchParams(entry.search), {});
    const svg = render(config, resolveInstant(config, 0));
    console.log(`${svg === entry.svg ? 'unchanged' : 'updated  '} ${file} ${name}`);
    entry.svg = svg;
  }
  writeFileSync(path, JSON.stringify(cases, null, 1));
}
