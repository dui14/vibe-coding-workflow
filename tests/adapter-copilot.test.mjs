import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { walk } from '../cli/fsx.mjs';
import { cli, gitRepo, git, runHook, summaryLine } from './helpers.mjs';
import { parseFrontmatter } from '../cli/adapters/_shared.mjs';
import copilot, { copilotTools, agentFrontmatter, instructionLines, hooksConfig } from '../cli/adapters/copilot.mjs';

const fm = (text) => parseFrontmatter(`---\n${text}\n---\nbody`).fields;

test('claude tool names map to copilot tool aliases', () => {
  assert.deepEqual(copilotTools(fm('tools: Read, Grep, Glob, Agent, Skill, TodoWrite, AskUserQuestion, WebFetch, WebSearch')), ['read', 'search', 'agent', 'web', 'todo']);
  assert.deepEqual(copilotTools(fm('tools: Read, Write, Edit, Bash')), ['read', 'edit', 'execute']);
  assert.deepEqual(copilotTools(fm('disallowedTools: Edit, Write, MultiEdit, NotebookEdit')), ['read', 'search', 'execute', 'agent', 'web', 'todo']);
  assert.equal(copilotTools(fm('name: builder')), null);
});

test('agent frontmatter has name, description, tools, and a model only when configured', () => {
  const source = { name: 'scout', description: 'Explores.', fields: fm('name: scout\ndisallowedTools: Edit, Write') };
  assert.deepEqual(agentFrontmatter(source, null), [
    ['name', 'scout'],
    ['description', 'Explores.'],
    ['tools', "['read', 'search', 'execute', 'agent', 'web', 'todo']"]
  ]);
  assert.deepEqual(agentFrontmatter({ name: 'builder', description: 'Builds.', fields: [] }, 'gpt-5'), [
    ['name', 'builder'],
    ['description', 'Builds.'],
    ['model', 'gpt-5']
  ]);
});

test('instructions point to AGENTS.md with the approval keyword', () => {
  const lines = instructionLines({ approval: { keyword: 'go' } });
  assert.equal(lines[0], '## vibe-coding-workflow');
  assert.ok(lines.length >= 3 && lines.length <= 5);
  assert.match(lines[1], /AGENTS\.md/);
  assert.match(lines[1], /`go`/);
  assert.ok(lines.some((line) => line.includes('.github/skills/')));
  assert.match(instructionLines({})[1], /`approve`/);
});

test('hooks config uses copilot events and the shared hook scripts', () => {
  const { version, hooks } = hooksConfig();
  assert.equal(version, 1);
  assert.equal(hooks.preToolUse[0].command, 'node ".agents/hooks/guard.mjs" --tool copilot');
  assert.equal(hooks.userPromptSubmitted[0].command, 'node ".agents/hooks/approve.mjs" --tool copilot');
  assert.equal(hooks.agentStop[0].command, 'node ".agents/hooks/verify.mjs" --tool copilot');
  for (const list of Object.values(hooks)) assert.equal(list[0].type, 'command');
});

test('doctor reports trusted folder info and warns when claude is also installed', () => {
  assert.deepEqual(copilot.doctor('.', { manifest: { agents: ['copilot'] } }).map(([level]) => level), ['info']);
  const both = copilot.doctor('.', { manifest: { agents: ['claude', 'copilot'] } });
  assert.ok(both.some(([level, message]) => level === 'warn' && /\.claude\/settings\.json/.test(message)));
});

const EXPECTED = [
  '.github/copilot-instructions.md',
  '.github/hooks/vibe-coding-workflow.json',
  '.github/skills/clarify-plan/SKILL.md',
  '.mcp.json',
  ...['orchestrator', 'scout', 'planner', 'builder', 'worker', 'reviewer'].map((role) => `.github/agents/${role}.agent.md`)
];

test('init with copilot writes valid files, is idempotent, and passes doctor', (t) => {
  const dir = gitRepo(t);
  mkdirSync(join(dir, '.github'));
  writeFileSync(join(dir, '.github/copilot-instructions.md'), '# My rules\nUse tabs.\n');
  const first = cli(['init', '--yes', '--agents', 'copilot', '--case', '1', '--dir', dir]);
  assert.equal(first.status, 0, first.stderr);
  for (const path of walk(dir).filter((item) => item.endsWith('.json') && !item.startsWith('.git/'))) {
    assert.doesNotThrow(() => JSON.parse(readFileSync(join(dir, path), 'utf8')), path);
  }
  for (const path of EXPECTED) assert.ok(existsSync(join(dir, path)), path);
  assert.equal(existsSync(join(dir, '.claude/settings.json')), false);

  const instructions = readFileSync(join(dir, '.github/copilot-instructions.md'), 'utf8');
  assert.ok(instructions.startsWith('# My rules\nUse tabs.\n'));
  assert.match(instructions, /## vibe-coding-workflow/);

  const scout = parseFrontmatter(readFileSync(join(dir, '.github/agents/scout.agent.md'), 'utf8'));
  assert.deepEqual(scout.fields.map(([key]) => key), ['name', 'description', 'tools']);
  const skill = parseFrontmatter(readFileSync(join(dir, '.github/skills/clarify-plan/SKILL.md'), 'utf8'));
  assert.equal(skill.fields.find(([key]) => key === 'name')[1], 'clarify-plan');

  const second = cli(['init', '--yes', '--dir', dir]);
  assert.equal(second.status, 0, second.stderr);
  for (const label of ['Core', 'Adapters']) {
    const counts = summaryLine(second.stdout, label);
    assert.equal(counts.created + counts.updated + counts.merged + counts.removed, 0, `${label}: ${second.stdout}`);
  }
  const doctor = cli(['doctor', '--dir', dir]);
  assert.equal(doctor.status, 0, doctor.stdout);
  assert.match(doctor.stdout, /chat\.useHooks/);
});

test('a model set for copilot in models.json reaches the agent file', (t) => {
  const dir = gitRepo(t);
  assert.equal(cli(['init', '--yes', '--agents', 'copilot', '--case', '1', '--dir', dir]).status, 0);
  const modelsPath = join(dir, '.agents/models.json');
  const models = JSON.parse(readFileSync(modelsPath, 'utf8'));
  models.copilot = { fast: 'my-fast-model' };
  writeFileSync(modelsPath, JSON.stringify(models));
  assert.equal(cli(['sync', '--dir', dir]).status, 0);
  assert.match(readFileSync(join(dir, '.github/agents/scout.agent.md'), 'utf8'), /^model: my-fast-model$/m);
  assert.doesNotMatch(readFileSync(join(dir, '.github/agents/builder.agent.md'), 'utf8'), /^model:/m);
});

test('init with claude and copilot shares a valid .mcp.json and warns in doctor', (t) => {
  const dir = gitRepo(t);
  const result = cli(['init', '--yes', '--agents', 'claude,copilot', '--case', '1', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  const mcp = JSON.parse(readFileSync(join(dir, '.mcp.json'), 'utf8'));
  assert.equal(typeof mcp.mcpServers, 'object');
  assert.ok(existsSync(join(dir, '.claude/settings.json')));
  assert.ok(existsSync(join(dir, '.github/hooks/vibe-coding-workflow.json')));
  const doctor = cli(['doctor', '--dir', dir]);
  assert.equal(doctor.status, 0, doctor.stdout);
  assert.match(doctor.stdout, /warn\s+Copilot also runs the hooks/);
});

test('copilot guard hook blocks code edits on a feature branch before approval', (t) => {
  const dir = gitRepo(t);
  assert.equal(cli(['init', '--yes', '--agents', 'copilot', '--case', '1', '--dir', dir]).status, 0);
  git(dir, 'add', '-A');
  git(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'setup');
  git(dir, 'switch', '-q', '-c', 'feat/a');
  const args = ['--tool', 'copilot'];
  const edit = (filePath) => ({ toolName: 'editFiles', toolArgs: JSON.stringify({ filePath }) });

  const blocked = runHook(dir, 'guard.mjs', edit('src/a.ts'), {}, args);
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /needs an approved plan/);
  assert.equal(runHook(dir, 'guard.mjs', edit('spec/features/a.md'), {}, args).status, 0);
});
