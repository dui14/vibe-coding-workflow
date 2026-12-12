import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeTraffic } from '../.github/scripts/traffic.mjs';

const day = (date, count, uniques = 1) => ({ timestamp: `${date}T00:00:00Z`, count, uniques });

test('the old 14-day count becomes the base and new days are added on top', () => {
  const next = mergeTraffic({ count: 243 }, { clones: [day('2026-12-10', 5), day('2026-12-11', 3)] });
  assert.equal(next.base, 243);
  assert.equal(next.count, 251);
});

test('days seen again are replaced, not added twice, and days out of the window are kept', () => {
  const first = mergeTraffic({ count: 10 }, { clones: [day('2026-11-01', 4), day('2026-12-11', 2)] });
  const second = mergeTraffic(first, { clones: [day('2026-12-11', 6), day('2026-12-12', 1)] });
  assert.equal(second.count, 10 + 4 + 6 + 1);
  assert.deepEqual(Object.keys(second.days), ['2026-11-01', '2026-12-11', '2026-12-12']);
});

test('an empty API response keeps the total', () => {
  const first = mergeTraffic({}, { clones: [day('2026-12-01', 7)] });
  assert.equal(mergeTraffic(first, { count: 0, clones: [] }).count, 7);
});
