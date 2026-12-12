import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, gitRepo, git, tempDir } from './helpers.mjs';

const SCRIPT = join(ROOT, 'templates', 'core', '.agents', 'skills', 'map-system', 'scripts', 'system-model.mjs');
const { validateModel, driftWarnings, renderModel, main } = await import(new URL(`file:///${SCRIPT.replace(/\\/g, '/')}`).href);

function project(dir) {
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src/routes.ts'), 'a\nb\nc\nd\n');
  writeFileSync(join(dir, 'src/service.ts'), 'a\nb\nc\n');
  return dir;
}

function model(overrides = {}) {
  return {
    version: 1,
    commit: 'abc1234',
    nodes: [
      { id: 'api', kind: 'entry', label: 'POST /orders', evidence: 'src/routes.ts:2' },
      { id: 'svc', kind: 'module', label: 'OrderService', evidence: 'src/service.ts:1' },
      { id: 'pay', kind: 'external', label: 'Payments "API"' }
    ],
    edges: [
      { id: 'e1', from: 'api', to: 'svc', kind: 'call', evidence: 'src/routes.ts:3', status: 'verified', trace: 'npm test' },
      { id: 'e2', from: 'svc', to: 'pay', kind: 'http', evidence: 'src/service.ts:2', status: 'static-only' }
    ],
    flows: [{ id: 'checkout', name: 'Checkout', entry: 'api', steps: ['e1', 'e2'], risk: 'high' }],
    ...overrides
  };
}

test('a model whose evidence matches the code has no errors', (t) => {
  assert.deepEqual(validateModel(model(), project(tempDir(t))), []);
});

test('check reports evidence and structure errors', (t) => {
  const dir = project(tempDir(t));
  const bad = model();
  bad.nodes[0].evidence = 'src/missing.ts:1';
  bad.nodes[1].evidence = 'src/service.ts:99';
  bad.edges[0].trace = undefined;
  bad.edges[1].to = 'nowhere';
  bad.flows[0].steps = ['e2', 'e1'];
  const errors = validateModel(bad, dir).join('\n');
  assert.match(errors, /src\/missing\.ts does not exist/);
  assert.match(errors, /line 99 is outside src\/service\.ts/);
  assert.match(errors, /status verified needs a trace/);
  assert.match(errors, /to "nowhere" is not a node/);
  assert.match(errors, /step "e2" starts at "svc", which the flow has not reached/);
});

test('drift is reported for evidence files changed since the recorded commit', (t) => {
  const dir = project(gitRepo(t));
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'code');
  const current = model({ commit: git(dir, 'rev-parse', '--short', 'HEAD') });
  assert.deepEqual(driftWarnings(current, dir), []);
  writeFileSync(join(dir, 'src/service.ts'), 'a\nb\nc\nchanged\n');
  assert.match(driftWarnings(current, dir).join('\n'), /src\/service\.ts changed since/);

  mkdirSync(join(dir, 'docs/system'), { recursive: true });
  writeFileSync(join(dir, 'docs/system/model.json'), JSON.stringify(current));
  const lines = [];
  assert.equal(main(['check'], dir, (line) => lines.push(line)), 0);
  assert.equal(main(['check', '--strict'], dir, () => {}), 1);
  assert.match(lines.at(-1), /0 errors, 1 warnings/);
});

test('render writes an overview and one sequence diagram per flow', (t) => {
  const dir = project(tempDir(t));
  mkdirSync(join(dir, 'docs/system'), { recursive: true });
  writeFileSync(join(dir, 'docs/system/model.json'), JSON.stringify(model()));
  assert.equal(main(['render'], dir, () => {}), 0);
  const text = readFileSync(join(dir, 'docs/system/diagrams.md'), 'utf8');
  assert.match(text, /at commit `abc1234`/);
  assert.match(text, /flowchart LR/);
  assert.match(text, /n0 -->\|call\| n1/);
  assert.match(text, /n1 -\.->\|http\| n2/);
  assert.match(text, /## Flow: Checkout \(risk: high\)/);
  assert.match(text, /participant n2 as Payments #quot;API#quot;/);
  assert.equal(renderModel(model()), text);

  writeFileSync(join(dir, 'docs/system/model.json'), JSON.stringify(model({ version: 2 })));
  assert.equal(main(['render'], dir, () => {}), 1);
});
