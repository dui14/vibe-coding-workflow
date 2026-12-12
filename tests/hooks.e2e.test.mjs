import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdirSync, utimesSync, symlinkSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { cli, gitRepo, git, runHook, tempDir } from './helpers.mjs';
import { mainRoot } from '../templates/core/.agents/hooks/lib.mjs';

const PENDING_PLAN = '# Fix login\n\nStatus: awaiting-approval\n\n## Acceptance\n- `node -e "process.exit(0)"` exits 0\n';

function setup(t) {
  const dir = gitRepo(t);
  assert.equal(cli(['init', '--yes', '--case', '1', '--dir', dir]).status, 0);
  git(dir, 'add', '-A');
  git(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'setup');
  return dir;
}

const write = (dir, rel, agent) => ({
  tool_name: 'Write',
  tool_input: { file_path: join(dir, rel), content: 'x' },
  ...(agent ? { agent_id: 'a1', agent_type: agent } : { agent_type: 'orchestrator' })
});

test('approval flow gates builder writes and dispatch', (t) => {
  const dir = setup(t);
  git(dir, 'switch', '-q', '-c', 'fix/login');

  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'src/a.ts')).status, 2);
  assert.equal(runHook(dir, 'dispatch.mjs', { tool_name: 'Agent', tool_input: { subagent_type: 'builder' } }).status, 2);
  assert.equal(runHook(dir, 'dispatch.mjs', { tool_name: 'Agent', tool_input: { subagent_type: 'scout' } }).status, 0);

  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'spec/plans/fix-login.md', 'planner')).status, 0);
  mkdirSync(join(dir, 'spec/plans'), { recursive: true });
  writeFileSync(join(dir, 'spec/plans/fix-login.md'), PENDING_PLAN);
  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'src/a.ts', 'builder')).status, 2);

  const forged = runHook(dir, 'guard.mjs', {
    tool_name: 'Edit',
    agent_id: 'a1',
    agent_type: 'planner',
    tool_input: { file_path: join(dir, 'spec/plans/fix-login.md'), old_string: 'awaiting-approval', new_string: 'approved' }
  });
  assert.equal(forged.status, 2);
  assert.match(forged.stderr, /Only the user/);

  const ignored = runHook(dir, 'approve.mjs', { prompt: 'please do not approve yet' });
  assert.equal(ignored.status, 0);
  assert.match(readFileSync(join(dir, 'spec/plans/fix-login.md'), 'utf8'), /Status: awaiting-approval/);

  const approved = runHook(dir, 'approve.mjs', { prompt: 'approve' });
  assert.equal(approved.status, 0);
  assert.match(approved.stdout, /approved spec\/plans\/fix-login\.md/);
  assert.match(readFileSync(join(dir, 'spec/plans/fix-login.md'), 'utf8'), /Status: approved\nApproved-at: /);

  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'src/a.ts', 'builder')).status, 0);
  assert.equal(runHook(dir, 'dispatch.mjs', { tool_name: 'Agent', tool_input: { subagent_type: 'builder' } }).status, 0);
  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'src/a.ts')).status, 2);
  assert.equal(runHook(dir, 'dispatch.mjs', { tool_name: 'Agent', tool_input: { subagent_type: 'general-purpose' } }).status, 2);
});

test('base branch blocks writes and commits', (t) => {
  const dir = setup(t);
  mkdirSync(join(dir, 'spec/plans'), { recursive: true });
  writeFileSync(join(dir, 'spec/plans/feat-a.md'), PENDING_PLAN.replace('awaiting-approval', 'approved'));

  const blocked = runHook(dir, 'guard.mjs', write(dir, 'src/a.ts', 'builder'));
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /base branch "main"/);
  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'spec/plans/feat-b.md', 'planner')).status, 0);

  writeFileSync(join(dir, 'a.txt'), 'x');
  git(dir, 'add', 'a.txt');
  const commit = spawnSync('git', ['commit', '-q', '-m', 'on main'], { cwd: dir, encoding: 'utf8' });
  assert.notEqual(commit.status, 0);
  assert.match(commit.stderr, /base branch "main" are blocked/);

  git(dir, 'switch', '-q', '-c', 'feat/a');
  const allowed = spawnSync('git', ['commit', '-q', '-m', 'on branch'], { cwd: dir, encoding: 'utf8' });
  assert.equal(allowed.status, 0, allowed.stderr);
});

test('stop hook runs verify commands only when the tree changed', (t) => {
  const dir = setup(t);
  git(dir, 'switch', '-q', '-c', 'feat/v');
  const projectPath = join(dir, '.agents/project.json');
  const project = JSON.parse(readFileSync(projectPath, 'utf8'));
  project.verify.commands = ['node -e "process.exit(3)"'];
  writeFileSync(projectPath, JSON.stringify(project));

  const failed = runHook(dir, 'verify.mjs', { stop_hook_active: false });
  assert.equal(failed.status, 2);
  assert.match(failed.stderr, /exit 3/);
  assert.equal(runHook(dir, 'verify.mjs', { stop_hook_active: true }).status, 0);

  project.verify.commands = ['node -e "process.exit(0)"'];
  writeFileSync(projectPath, JSON.stringify(project));
  assert.equal(runHook(dir, 'verify.mjs', { stop_hook_active: false }).status, 0);
});

test('approval in the main checkout is honored inside a linked worktree', (t) => {
  const dir = setup(t);
  mkdirSync(join(dir, 'spec/plans'), { recursive: true });
  writeFileSync(join(dir, 'spec/plans/feat-wt.md'), PENDING_PLAN.replace('awaiting-approval', 'approved'));
  const tree = join(dir, '.worktrees', 'feat-wt');
  git(dir, 'worktree', 'add', '-q', '-b', 'feat/wt', tree);
  const input = { tool_name: 'Write', agent_id: 'a1', agent_type: 'builder', tool_input: { file_path: join(tree, 'src/a.ts'), content: 'x' } };
  const result = runHook(tree, 'guard.mjs', input);
  assert.equal(result.status, 0, result.stderr);
  writeFileSync(join(dir, 'spec/plans/feat-wt.md'), PENDING_PLAN);
  assert.equal(runHook(tree, 'guard.mjs', input).status, 2);
});

test('case 1: one spec approval takes an idea to a build on a branch', (t) => {
  const dir = setup(t);
  for (const rel of ['ai-context/01-product.md', 'spec/features/login.md', 'spec/progress.md', 'AGENTS.md', 'docs/system/model.json', '.agents/skills/stack-api/SKILL.md', '.agents/project.json']) {
    assert.equal(runHook(dir, 'guard.mjs', write(dir, rel, 'planner')).status, 0, rel);
  }
  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'src/app.ts', 'builder')).status, 2);
  assert.equal(runHook(dir, 'dispatch.mjs', { tool_name: 'Agent', tool_input: { subagent_type: 'builder' } }).status, 2);

  mkdirSync(join(dir, 'spec/plans'), { recursive: true });
  mkdirSync(join(dir, 'spec/features'), { recursive: true });
  writeFileSync(join(dir, 'spec/features/login.md'), '# Login\n');
  writeFileSync(join(dir, 'spec/plans/spec-app.md'), '# Spec: app\n\nStatus: awaiting-approval\n');
  assert.match(runHook(dir, 'approve.mjs', { prompt: 'approve' }).stdout, /approved spec\/plans\/spec-app\.md/);

  const onBase = runHook(dir, 'guard.mjs', write(dir, 'src/app.ts', 'builder'));
  assert.equal(onBase.status, 2);
  assert.match(onBase.stderr, /base branch/);
  assert.equal(runHook(dir, 'dispatch.mjs', { tool_name: 'Agent', tool_input: { subagent_type: 'worker' } }).status, 0);

  git(dir, 'switch', '-q', '-c', 'feat/app');
  git(dir, 'add', '-A');
  const commit = spawnSync('git', ['commit', '-q', '-m', 'docs: project context and spec'], { cwd: dir, encoding: 'utf8' });
  assert.equal(commit.status, 0, commit.stderr);
  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'src/app.ts', 'builder')).status, 0);
  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'src/billing.ts', 'builder')).status, 0);

  const later = join(dir, 'spec/plans/feat-export.md');
  writeFileSync(later, PENDING_PLAN);
  const future = new Date(Date.now() + 60000);
  utimesSync(later, future, future);
  assert.equal(runHook(dir, 'guard.mjs', write(dir, 'src/export.ts', 'builder')).status, 2);
});

test('a worktree reached through a link or short path still finds the main checkout', (t) => {
  const dir = setup(t);
  const tree = join(dir, '.worktrees', 'feat-link');
  git(dir, 'worktree', 'add', '-q', '-b', 'feat/link', tree);
  const link = join(tempDir(t), 'link');
  symlinkSync(tree, link, 'junction');
  assert.equal(realpathSync.native(mainRoot(link)), realpathSync.native(dir));
});
