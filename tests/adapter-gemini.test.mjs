import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { cli, gitRepo, git, runHook, tempDir, summaryLine } from './helpers.mjs';
import { parseFrontmatter, fieldValue } from '../cli/adapters/_shared.mjs';
import { adapterById } from '../cli/adapters/index.mjs';
import gemini, { geminiMcpServers, geminiSettings, geminiAgentFiles } from '../cli/adapters/gemini.mjs';

const REGISTRY = {
  context7: { type: 'http', url: 'https://mcp.context7.com/mcp', headers: { CONTEXT7_API_KEY: '${CONTEXT7_API_KEY}' }, env: ['CONTEXT7_API_KEY'] },
  playwright: { type: 'stdio', command: 'npx', args: ['@playwright/mcp@latest'], env: [] },
  my_tool: { type: 'stdio', command: 'tool', args: ['serve'], env: ['TOOL_KEY'] }
};

function readSettings(dir) {
  return JSON.parse(readFileSync(join(dir, '.gemini/settings.json'), 'utf8'));
}

function setupAgents(t, roles) {
  const dir = tempDir(t);
  mkdirSync(join(dir, '.agents/agents'), { recursive: true });
  for (const role of roles) writeFileSync(join(dir, `.agents/agents/${role}.md`), `---\nname: ${role}\ndescription: The ${role}: does work.\ntools: Read, Grep\n---\n\nYou are the ${role}.\n`);
  return dir;
}

test('gemini adapter is registered with its metadata', (t) => {
  assert.equal(adapterById('gemini'), gemini);
  assert.equal(gemini.label, 'Gemini CLI');
  assert.equal(gemini.order, 30);
  assert.deepEqual(gemini.generatedPrefixes, ['.gemini/agents/']);
  assert.deepEqual(gemini.jsonFiles, ['.gemini/settings.json']);
  assert.deepEqual(gemini.defaultModels, {});
  const notes = gemini.doctor(tempDir(t));
  assert.ok(notes.some(([level, message]) => level === 'warn' && /AGENTS\.md/.test(message)));
  assert.ok(notes.some(([, message]) => /trust/.test(message)));
  assert.ok(notes.some(([, message]) => /Antigravity/.test(message)));
});

test('registry servers are translated to gemini mcpServers', () => {
  const servers = geminiMcpServers(REGISTRY, ['context7', 'playwright', 'my_tool', 'missing']);
  assert.deepEqual(servers.context7, { httpUrl: 'https://mcp.context7.com/mcp', headers: { CONTEXT7_API_KEY: '${CONTEXT7_API_KEY}' } });
  assert.deepEqual(servers.playwright, { command: 'npx', args: ['@playwright/mcp@latest'] });
  assert.deepEqual(servers['my-tool'], { command: 'tool', args: ['serve'], env: { TOOL_KEY: '${TOOL_KEY}' } });
  assert.deepEqual(Object.keys(servers), ['context7', 'playwright', 'my-tool']);
});

test('settings set context files, mcp servers, and named hooks', () => {
  const settings = geminiSettings(REGISTRY, ['playwright']);
  assert.deepEqual(settings.context.fileName, ['AGENTS.md', 'GEMINI.md']);
  assert.deepEqual(Object.keys(settings.mcpServers), ['playwright']);
  const [before] = settings.hooks.BeforeTool;
  assert.equal(before.matcher, 'write_file|replace');
  assert.deepEqual(before.hooks[0], { name: 'vibe-guard', type: 'command', command: 'node ".agents/hooks/guard.mjs" --tool gemini', timeout: 30000 });
  assert.equal(settings.hooks.BeforeAgent[0].hooks[0].name, 'vibe-approve');
  assert.equal(settings.hooks.BeforeAgent[0].hooks[0].command, 'node ".agents/hooks/approve.mjs" --tool gemini');
  assert.equal(settings.hooks.AfterAgent[0].hooks[0].name, 'vibe-verify');
  assert.equal(settings.hooks.AfterAgent[0].hooks[0].command, 'node ".agents/hooks/verify.mjs" --tool gemini');
  assert.equal(settings.hooks.BeforeAgent[0].matcher, undefined);
});

test('subagents get gemini frontmatter and skip the orchestrator', (t) => {
  const dir = setupAgents(t, ['orchestrator', 'scout', 'builder', 'reviewer']);
  const team = { roles: { scout: { tier: 'fast' }, builder: { tier: 'default' }, reviewer: { tier: 'inherit' } } };
  const files = geminiAgentFiles(dir, team, { fast: 'gemini-flash' });
  assert.deepEqual(files.map((file) => file.path), ['.gemini/agents/builder.md', '.gemini/agents/reviewer.md', '.gemini/agents/scout.md']);
  assert.ok(files.every((file) => file.strategy === 'generated'));
  const scout = parseFrontmatter(files.find((file) => file.path.endsWith('scout.md')).content);
  assert.deepEqual(scout.fields.map(([key]) => key), ['name', 'description', 'kind', 'model']);
  assert.equal(fieldValue(scout.fields, 'name'), 'scout');
  assert.equal(JSON.parse(fieldValue(scout.fields, 'description')), 'The scout: does work.');
  assert.equal(fieldValue(scout.fields, 'kind'), 'local');
  assert.equal(fieldValue(scout.fields, 'model'), 'gemini-flash');
  assert.equal(scout.body, '\nYou are the scout.\n');
  for (const name of ['builder', 'reviewer']) {
    const { fields } = parseFrontmatter(files.find((file) => file.path.endsWith(`${name}.md`)).content);
    assert.equal(fieldValue(fields, 'model'), undefined);
    assert.equal(fieldValue(fields, 'tools'), undefined);
  }
});

test('init with gemini writes settings and agents and is idempotent', (t) => {
  const dir = gitRepo(t);
  const first = cli(['init', '--yes', '--agents', 'gemini', '--case', '1', '--dir', dir]);
  assert.equal(first.status, 0, first.stderr);
  const settings = readSettings(dir);
  assert.deepEqual(settings.context.fileName, ['AGENTS.md', 'GEMINI.md']);
  assert.equal(typeof settings.mcpServers, 'object');
  assert.ok(settings.hooks.BeforeTool && settings.hooks.BeforeAgent && settings.hooks.AfterAgent);
  for (const name of ['scout', 'planner', 'builder', 'worker', 'reviewer']) assert.ok(existsSync(join(dir, `.gemini/agents/${name}.md`)), name);
  assert.ok(!existsSync(join(dir, '.gemini/agents/orchestrator.md')));
  assert.ok(!existsSync(join(dir, '.gemini/skills')));

  const second = cli(['init', '--yes', '--agents', 'gemini', '--case', '1', '--dir', dir]);
  assert.equal(second.status, 0, second.stderr);
  for (const label of ['Core', 'Adapters']) {
    const counts = summaryLine(second.stdout, label);
    assert.equal(counts.created, 0, `${label}: ${second.stdout}`);
    assert.equal(counts.updated, 0, `${label}: ${second.stdout}`);
    assert.equal(counts.merged, 0, `${label}: ${second.stdout}`);
  }
  const doctor = cli(['doctor', '--dir', dir]);
  assert.equal(doctor.status, 0);
  assert.doesNotMatch(doctor.stdout, /context\.fileName/);
  assert.match(doctor.stdout, /info +Gemini CLI: trust the project hooks/);
});

test('existing gemini settings keep user keys and a string fileName', (t) => {
  const dir = gitRepo(t);
  mkdirSync(join(dir, '.gemini'));
  writeFileSync(join(dir, '.gemini/settings.json'), JSON.stringify({ model: { name: 'gemini-pro' }, context: { fileName: 'NOTES.md' } }));
  const result = cli(['init', '--yes', '--agents', 'gemini', '--case', '1', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  const settings = readSettings(dir);
  assert.equal(settings.model.name, 'gemini-pro');
  assert.equal(settings.context.fileName, 'NOTES.md');
  assert.ok(settings.hooks.BeforeTool);
  const doctor = cli(['doctor', '--dir', dir]);
  assert.equal(doctor.status, 0);
  assert.match(doctor.stdout, /warn +Gemini CLI: context\.fileName .*"NOTES\.md".*AGENTS\.md/);
});

test('claude and gemini can be installed together', (t) => {
  const dir = gitRepo(t);
  const result = cli(['init', '--yes', '--agents', 'claude,gemini', '--case', '1', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(existsSync(join(dir, '.claude/settings.json')));
  assert.ok(existsSync(join(dir, '.gemini/settings.json')));
  assert.equal(cli(['doctor', '--dir', dir]).status, 0);
});

test('gemini hooks enforce the plan gate and verify quietly', (t) => {
  const dir = gitRepo(t);
  assert.equal(cli(['init', '--yes', '--agents', 'gemini', '--case', '1', '--dir', dir]).status, 0);
  git(dir, 'add', '-A');
  git(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'setup');
  git(dir, 'switch', '-q', '-c', 'feat/a');
  const args = ['--tool', 'gemini'];
  const env = { CLAUDE_PROJECT_DIR: '', GEMINI_PROJECT_DIR: dir };

  const blocked = runHook(dir, 'guard.mjs', { tool_name: 'write_file', tool_input: { file_path: 'src/a.ts', content: 'x' } }, env, args);
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /needs an approved plan/);
  assert.equal(runHook(dir, 'guard.mjs', { tool_name: 'write_file', tool_input: { file_path: 'spec/features/a.md', content: 'x' } }, env, args).status, 0);

  const verify = runHook(dir, 'verify.mjs', { stop_hook_active: false }, env, args);
  assert.equal(verify.status, 0);
  assert.equal(verify.stdout, '');
});
