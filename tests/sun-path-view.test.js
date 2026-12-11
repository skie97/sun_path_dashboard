// Characterisation tests: the SVG must match what the original single-file page drew
// (tests/fixtures/sun-path-golden.json was captured from that page before the move to modules).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readConfig, resolveInstant } from '../src/config.js';
import { renderSunPath } from '../src/sun-path/sun-path-view.js';

const golden = JSON.parse(readFileSync(new URL('./fixtures/sun-path-golden.json', import.meta.url), 'utf8'));

for (const [name, { search, svg }] of Object.entries(golden)) {
  test(`should_draw_the_same_sun_path_as_the_original_page_for_${name}`, () => {
    const config = readConfig(new URLSearchParams(search), {});
    const instant = resolveInstant(config, 0);
    assert.equal(renderSunPath(config, instant), svg);
  });
}
