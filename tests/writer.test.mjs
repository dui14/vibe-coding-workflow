import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyPlan, mergeJson, hash } from '../cli/fsx.mjs';
import { tempDir } from './helpers.mjs';

test('mergeJson keeps user values and unions arrays', () => {
  const merged = mergeJson({ a: 1, list: [1], nested: { keep: true } }, { a: 2, b: 3, list: [1, 2], nested: { add: 1 } });
  assert.deepEqual(merged, { a: 1, b: 3, list: [1, 2], nested: { keep: true, add: 1 } });
});

test('create never overwrites an existing file', (t) => {
  const dir = tempDir(t);
  writeFileSync(join(dir, 'AGENTS.md'), 'mine');
  const manifest = { files: {} };
  const [result] = applyPlan(dir, [{ path: 'AGENTS.md', content: 'template', strategy: 'create' }], manifest);
  assert.equal(result.action, 'skipped');
  assert.equal(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), 'mine');
});

test('generated files update only when untouched since last write', (t) => {
  const dir = tempDir(t);
  const manifest = { files: {} };
  applyPlan(dir, [{ path: 'g.md', content: 'v1', strategy: 'generated' }], manifest);
  assert.equal(applyPlan(dir, [{ path: 'g.md', content: 'v2', strategy: 'generated' }], manifest)[0].action, 'updated');
  writeFileSync(join(dir, 'g.md'), 'hand edit');
  const [result] = applyPlan(dir, [{ path: 'g.md', content: 'v3', strategy: 'generated' }], manifest);
  assert.deepEqual([result.action, result.reason], ['skipped', 'edited by hand']);
  assert.equal(manifest.files['g.md'], hash(Buffer.from('v2')));
});

test('json-merge preserves user keys and is idempotent', (t) => {
  const dir = tempDir(t);
  writeFileSync(join(dir, 's.json'), JSON.stringify({ model: 'sonnet', permissions: { allow: ['x'] } }));
  const entry = { path: 's.json', content: { model: 'opus', hooks: { Stop: [{ a: 1 }] } }, strategy: 'json-merge' };
  assert.equal(applyPlan(dir, [entry], { files: {} })[0].action, 'merged');
  assert.equal(applyPlan(dir, [entry], { files: {} })[0].action, 'unchanged');
  const saved = JSON.parse(readFileSync(join(dir, 's.json'), 'utf8'));
  assert.equal(saved.model, 'sonnet');
  assert.deepEqual(saved.permissions, { allow: ['x'] });
  assert.deepEqual(saved.hooks, { Stop: [{ a: 1 }] });
});

test('json-merge skips invalid JSON instead of clobbering it', (t) => {
  const dir = tempDir(t);
  writeFileSync(join(dir, 'bad.json'), '{ "a": 1, }');
  const [result] = applyPlan(dir, [{ path: 'bad.json', content: { b: 1 }, strategy: 'json-merge' }], { files: {} });
  assert.equal(result.action, 'skipped');
  assert.equal(readFileSync(join(dir, 'bad.json'), 'utf8'), '{ "a": 1, }');
});

test('append-lines adds only missing lines', (t) => {
  const dir = tempDir(t);
  writeFileSync(join(dir, '.gitignore'), 'node_modules/');
  const entry = { path: '.gitignore', content: ['node_modules/', '.worktrees/'], strategy: 'append-lines' };
  assert.equal(applyPlan(dir, [entry], { files: {} })[0].action, 'merged');
  assert.equal(applyPlan(dir, [entry], { files: {} })[0].action, 'unchanged');
  assert.equal(readFileSync(join(dir, '.gitignore'), 'utf8'), 'node_modules/\n.worktrees/\n');
});
