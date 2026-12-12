import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { walk } from '../cli/fsx.mjs';
import { cli, gitRepo, tempDir, git, summaryLine } from './helpers.mjs';

function jsonFiles(dir) {
  return walk(dir).filter((path) => path.endsWith('.json'));
}

for (const caseId of ['1', '2', '3']) {
  test(`init case ${caseId} writes valid files and is idempotent`, (t) => {
    const dir = gitRepo(t);
    const first = cli(['init', '--yes', '--case', caseId, '--dir', dir]);
    assert.equal(first.status, 0, first.stderr);
    for (const path of jsonFiles(dir)) assert.doesNotThrow(() => JSON.parse(readFileSync(join(dir, path), 'utf8')), path);
    for (const path of ['AGENTS.md', 'CLAUDE.md', '.mcp.json', '.claude/settings.json', '.claude/agents/orchestrator.md', '.claude/skills/clarify-plan/SKILL.md', '.claude/skills/map-system/scripts/system-model.mjs', '.claude/skills/prove-flow/SKILL.md', '.agents/manifest.json', '.githooks/pre-commit']) {
      assert.ok(existsSync(join(dir, path)), path);
    }
    assert.equal(existsSync(join(dir, 'idea.md')), caseId === '1');
    assert.equal(existsSync(join(dir, '.agents/skills/onboard-codebase')), caseId !== '1');
    assert.equal(existsSync(join(dir, '.agents/blueprints/observability.md')), caseId === '3');
    assert.equal(git(dir, 'config', '--get', 'core.hooksPath'), '.githooks');

    const second = cli(['init', '--yes', '--dir', dir]);
    assert.equal(second.status, 0, second.stderr);
    for (const label of ['Core', 'Adapters']) {
      const counts = summaryLine(second.stdout, label);
      assert.equal(counts.created + counts.updated + counts.merged + counts.removed, 0, `${label}: ${second.stdout}`);
    }
    const doctor = cli(['doctor', '--dir', dir]);
    assert.equal(doctor.status, 0, doctor.stdout);
  });
}

test('init preserves existing user config', (t) => {
  const dir = gitRepo(t);
  writeFileSync(join(dir, 'CLAUDE.md'), '# My notes\n');
  writeFileSync(join(dir, '.mcp.json'), JSON.stringify({ mcpServers: { mine: { type: 'stdio', command: 'x' } } }));
  writeFileSync(join(dir, 'AGENTS.md'), '# Mine\n');
  const result = cli(['init', '--yes', '--case', '2', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(dir, 'CLAUDE.md'), 'utf8'), '# My notes\n@AGENTS.md\n');
  assert.equal(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), '# Mine\n');
  const mcp = JSON.parse(readFileSync(join(dir, '.mcp.json'), 'utf8'));
  assert.ok(mcp.mcpServers.mine && mcp.mcpServers.context7);
  assert.match(result.stdout, /skipped AGENTS.md \(already exists\)/);
});

test('sync applies team and model changes, keeps hand edits, removes stale files', (t) => {
  const dir = gitRepo(t);
  assert.equal(cli(['init', '--yes', '--case', '1', '--dir', dir]).status, 0);
  const modelsPath = join(dir, '.agents/models.json');
  const models = JSON.parse(readFileSync(modelsPath, 'utf8'));
  models.claude.fast = 'sonnet';
  writeFileSync(modelsPath, JSON.stringify(models));
  writeFileSync(join(dir, '.claude/agents/reviewer.md'), 'hand edit');
  rmSync(join(dir, '.agents/skills/remember'), { recursive: true });

  const result = cli(['sync', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(join(dir, '.claude/agents/worker.md'), 'utf8'), /^model: sonnet$/m);
  assert.match(readFileSync(join(dir, '.claude/agents/orchestrator.md'), 'utf8'), /^model: inherit$/m);
  assert.equal(readFileSync(join(dir, '.claude/agents/reviewer.md'), 'utf8'), 'hand edit');
  assert.ok(!existsSync(join(dir, '.claude/skills/remember')));
  assert.match(result.stdout, /skipped \.claude\/agents\/reviewer\.md \(edited by hand\)/);
});

test('--no-team turns off the orchestrator gate', (t) => {
  const dir = gitRepo(t);
  assert.equal(cli(['init', '--yes', '--no-team', '--case', '1', '--dir', dir]).status, 0);
  const settings = JSON.parse(readFileSync(join(dir, '.claude/settings.json'), 'utf8'));
  assert.equal(settings.agent, undefined);
  assert.equal(JSON.parse(readFileSync(join(dir, '.agents/team.json'), 'utf8')).orchestratorOnly, false);
});

test('dry run writes nothing and sync needs init first', (t) => {
  const dir = tempDir(t);
  const dry = cli(['init', '--yes', '--dry-run', '--case', '1', '--dir', dir]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.deepEqual(walk(dir), []);
  const sync = cli(['sync', '--dir', dir]);
  assert.equal(sync.status, 1);
  assert.match(sync.stderr, /Run init first/);
});

test('invalid options fail with a clear message', () => {
  assert.match(cli(['init', '--yes', '--case', '9']).stderr, /Unknown case/);
  assert.match(cli(['init', '--yes', '--agents', 'nope']).stderr, /Unknown agent/);
  assert.match(cli(['init', '--bogus']).stderr, /Unknown option/);
});

test('UI skills are not bundled; init prints install commands and sync picks them up', (t) => {
  const dir = gitRepo(t);
  const result = cli(['init', '--yes', '--case', '1', '--ui', 'impeccable', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(!existsSync(join(dir, '.agents/skills/impeccable')));
  assert.match(result.stdout, /Install these yourself \(third-party, not bundled\):\n  npx skills add pbakaus\/impeccable  # impeccable UI skill\n  then run: npx dui14\/vibe-coding-workflow sync/);
  assert.match(cli(['doctor', '--dir', dir]).stdout, /UI skill impeccable is not installed/);

  mkdirSync(join(dir, '.agents/skills/impeccable'), { recursive: true });
  writeFileSync(join(dir, '.agents/skills/impeccable/SKILL.md'), '---\nname: impeccable\ndescription: test\n---\n');
  assert.equal(cli(['sync', '--dir', dir]).status, 0);
  assert.ok(existsSync(join(dir, '.claude/skills/impeccable/SKILL.md')));
  assert.doesNotMatch(cli(['doctor', '--dir', dir]).stdout, /UI skill impeccable/);
});

test('init runs git init in a folder that is not a repository', (t) => {
  const dir = tempDir(t);
  const result = cli(['init', '--yes', '--case', '1', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Initialized a git repository/);
  assert.ok(existsSync(join(dir, '.git')));
  assert.equal(git(dir, 'config', '--get', 'core.hooksPath'), '.githooks');
});
