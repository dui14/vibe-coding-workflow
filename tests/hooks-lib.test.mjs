import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  globToRegExp,
  matchesAny,
  checkWrite,
  checkPlanEdit,
  checkDispatch,
  parseApproval,
  setStatus,
  readStatus,
  applyEdit,
  resolveRole
} from '../templates/core/.agents/hooks/lib.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.mjs';

const team = JSON.parse(readFileSync(join(ROOT, 'templates/core/.agents/team.json'), 'utf8'));
const gitCfg = JSON.parse(readFileSync(join(ROOT, 'templates/core/.agents/git.json'), 'utf8'));
const onFeature = { branch: 'feat/x', base: 'main', hasCommits: true };
const onMain = { branch: 'main', base: 'main', hasCommits: true };

test('globToRegExp handles ** and *', () => {
  assert.ok(globToRegExp('spec/**').test('spec/plans/a.md'));
  assert.ok(globToRegExp('**/AGENTS.md').test('AGENTS.md'));
  assert.ok(globToRegExp('**/AGENTS.md').test('src/api/AGENTS.md'));
  assert.ok(globToRegExp('spec/plans/*.md').test('spec/plans/fix-a.md'));
  assert.ok(!globToRegExp('spec/plans/*.md').test('spec/plans/x/fix-a.md'));
  assert.ok(globToRegExp('**').test('anything/at/all.ts'));
  assert.ok(!matchesAny('src/a.ts', ['spec/**', 'docs/**']));
});

test('resolveRole distinguishes main session and subagents', () => {
  assert.equal(resolveRole({}, team), 'orchestrator');
  assert.equal(resolveRole({ agent_type: 'orchestrator' }, team), 'orchestrator');
  assert.equal(resolveRole({ agent_id: 'a1', agent_type: 'builder' }, team), 'builder');
  assert.equal(resolveRole({}, { ...team, orchestratorOnly: false }), null);
});

test('checkWrite blocks the orchestrator', () => {
  assert.match(checkWrite({ rel: 'src/a.ts', role: 'orchestrator', team, gitCfg, git: onFeature, approved: true }), /orchestrator does not write/);
});

test('checkWrite enforces role scopes', () => {
  assert.equal(checkWrite({ rel: 'src/a.ts', role: 'builder', team, gitCfg, git: onFeature, approved: true }), null);
  assert.match(checkWrite({ rel: 'spec/plans/a.md', role: 'builder', team, gitCfg, git: onFeature, approved: true }), /may not write/);
  assert.match(checkWrite({ rel: 'src/a.ts', role: 'scout', team, gitCfg, git: onFeature, approved: true }), /may not write/);
  assert.equal(checkWrite({ rel: 'spec/features/a.md', role: 'planner', team, gitCfg, git: onFeature, approved: false }), null);
  assert.match(checkWrite({ rel: 'src/a.ts', role: 'general-purpose', team, gitCfg, git: onFeature, approved: true }), /not part of the team/);
});

test('checkWrite requires approval for builder and worker', () => {
  assert.match(checkWrite({ rel: 'src/a.ts', role: 'builder', team, gitCfg, git: onFeature, approved: false }), /approved plan/);
  assert.match(checkWrite({ rel: 'README.md', role: 'worker', team, gitCfg, git: onFeature, approved: false }), /approved plan/);
});

test('checkWrite protects the base branch except plans and first commit', () => {
  assert.match(checkWrite({ rel: 'src/a.ts', role: 'builder', team, gitCfg, git: onMain, approved: true }), /base branch/);
  assert.equal(checkWrite({ rel: 'spec/plans/a.md', role: 'planner', team, gitCfg, git: onMain, approved: false }), null);
  assert.equal(checkWrite({ rel: 'src/a.ts', role: 'builder', team, gitCfg, git: { ...onMain, hasCommits: false }, approved: true }), null);
  assert.equal(checkWrite({ rel: 'src/a.ts', role: null, team, gitCfg: { ...gitCfg, protectBase: false }, git: onMain, approved: false }), null);
});

test('checkWrite blocks team agents outside the project', () => {
  assert.match(checkWrite({ rel: null, role: 'builder', team, gitCfg, git: onFeature, approved: true }), /outside the project/);
});

test('checkPlanEdit allows only the user to approve', () => {
  const pending = '# P\n\nStatus: awaiting-approval\n';
  const approved = setStatus(pending, 'approved');
  assert.match(checkPlanEdit({ current: pending, next: approved }), /Only the user/);
  assert.match(checkPlanEdit({ current: '', next: approved }), /Only the user/);
  assert.equal(checkPlanEdit({ current: '', next: pending }), null);
  assert.match(checkPlanEdit({ current: approved, next: `${approved}\nmore scope` }), /amended/);
  assert.equal(checkPlanEdit({ current: approved, next: setStatus(approved, 'amended') }), null);
  assert.equal(checkPlanEdit({ current: approved, next: setStatus(approved, 'done') }), null);
});

test('checkDispatch gates writing roles and unknown agents', () => {
  assert.match(checkDispatch({ subagentType: 'builder', team, approved: false }), /approved plan/);
  assert.equal(checkDispatch({ subagentType: 'builder', team, approved: true }), null);
  assert.equal(checkDispatch({ subagentType: 'scout', team, approved: false }), null);
  assert.equal(checkDispatch({ subagentType: 'Explore', team, approved: false }), null);
  assert.match(checkDispatch({ subagentType: undefined, team, approved: true }), /not part of the team/);
  assert.equal(checkDispatch({ subagentType: 'general-purpose', team: { ...team, orchestratorOnly: false }, approved: true }), null);
});

test('parseApproval needs the keyword as the first word', () => {
  assert.deepEqual(parseApproval('approve'), { slug: null });
  assert.deepEqual(parseApproval('  Approve fix-login.md'), { slug: 'fix-login' });
  assert.deepEqual(parseApproval('approve.'), { slug: null });
  assert.equal(parseApproval('do not approve yet'), null);
  assert.equal(parseApproval('approved'), null);
  assert.deepEqual(parseApproval('duyet', 'duyet'), { slug: null });
});

test('setStatus and readStatus round-trip with a timestamp', () => {
  const text = setStatus('# P\n\nStatus: awaiting-approval\n', 'approved', '2026-12-12T00:00:00.000Z');
  assert.equal(readStatus(text), 'approved');
  assert.match(text, /Approved-at: 2026-12-12/);
  assert.equal(readStatus(setStatus('# P\n', 'amended')), 'amended');
});

test('applyEdit reproduces Edit, MultiEdit and Write', () => {
  assert.equal(applyEdit('a b a', 'Edit', { old_string: 'a', new_string: 'c' }), 'c b a');
  assert.equal(applyEdit('a b a', 'Edit', { old_string: 'a', new_string: 'c', replace_all: true }), 'c b c');
  assert.equal(applyEdit('a b', 'MultiEdit', { edits: [{ old_string: 'a', new_string: 'x' }, { old_string: 'b', new_string: 'y' }] }), 'x y');
  assert.equal(applyEdit('old', 'Write', { content: 'new' }), 'new');
  assert.equal(applyEdit('x', 'NotebookEdit', {}), null);
});
