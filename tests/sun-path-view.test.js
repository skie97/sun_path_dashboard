// Regression tests: the SVG must match the reviewed reference drawings in
// tests/fixtures/sun-path-golden.json. After an intended change to the drawing, check the
// difference, then regenerate them with `node tools/update-golden-svgs.js`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readConfig, resolveInstant } from '../src/config.js';
import { renderSunPath } from '../src/sun-path/sun-path-view.js';

const golden = JSON.parse(readFileSync(new URL('./fixtures/sun-path-golden.json', import.meta.url), 'utf8'));

for (const [name, { search, svg }] of Object.entries(golden)) {
  test(`should_draw_the_reference_sun_path_for_${name}`, () => {
    const config = readConfig(new URLSearchParams(search), {});
    const instant = resolveInstant(config, 0);
    assert.equal(renderSunPath(config, instant), svg);
  });
}
