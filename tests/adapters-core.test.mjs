import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cli, gitRepo, git, runHook, tempDir } from './helpers.mjs';
import { normalizeInput, applyEdit, checkPlanEdit, checkWrite, toolFromArgs, contextMessage } from '../templates/core/.agents/hooks/lib.mjs';
import { renderToml, tomlTable, hasTable } from '../cli/toml.mjs';
import { applyPlan } from '../cli/fsx.mjs';
import { ADAPTERS } from '../cli/adapters/index.mjs';
import { envRef, hookCommand } from '../cli/adapters/_shared.mjs';

const PATCH = '*** Begin Patch\n*** Update File: src/a.ts\n@@\n-x\n+y\n*** Add File: src/b.ts\n+new\n*** Update File: src/c.ts\n*** Move to: src/d.ts\n*** End Patch';

test('hook input from every tool is normalized to the same shape', () => {
  assert.deepEqual(normalizeInput({ tool_name: 'Write', tool_input: { file_path: '/p/a.ts', content: 'x' } }).files, ['/p/a.ts']);
  const copilot = normalizeInput({ toolName: 'editFiles', toolArgs: JSON.stringify({ files: [{ filePath: 'src/x.ts' }, 'src/y.ts'] }) }, 'copilot');
  assert.equal(copilot.tool_name, 'editFiles');
  assert.deepEqual(copilot.files, ['src/x.ts', 'src/y.ts']);
  assert.deepEqual(normalizeInput({ tool_name: 'apply_patch', tool_input: { command: ['apply_patch', PATCH] } }, 'codex').files, ['src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.ts']);
  assert.deepEqual(normalizeInput({ tool_name: 'write_file', tool_input: { file_path: 'notes.md' } }, 'gemini').files, ['notes.md']);
  assert.equal(normalizeInput({ userPrompt: 'approve' }, 'copilot').prompt, 'approve');
  assert.equal(toolFromArgs(['--tool', 'codex']), 'codex');
  assert.equal(toolFromArgs(['--tool', 'unknown']), 'claude');
  assert.equal(contextMessage({ tool: 'gemini' }, 'hi'), '{"systemMessage":"hi"}');
  assert.equal(contextMessage({ tool: 'claude' }, 'hi'), 'hi\n');
});

test('a patch or a replace that approves a plan is detected', () => {
  const current = '# Plan\n\nStatus: awaiting-approval\n';
  const patch = '*** Begin Patch\n*** Update File: spec/plans/a.md\n@@\n-Status: awaiting-approval\n+Status: approved\n*** End Patch';
  assert.match(checkPlanEdit({ current, next: applyEdit(current, 'apply_patch', { command: patch }) }), /Only the user/);
  assert.match(checkPlanEdit({ current, next: applyEdit(current, 'replace', { old_string: 'awaiting-approval', new_string: 'approved' }) }), /Only the user/);
  assert.equal(checkPlanEdit({ current, next: applyEdit(current, 'write_file', { content: '# Plan\n\nStatus: amended\n' }) }), null);
});

test('plan gate blocks code writes until approval but allows documentation', () => {
  const team = { orchestratorOnly: true, roles: {} };
  const gitCfg = { protectBase: true, baseWritable: ['spec/**', 'docs/**'] };
  const state = { hasCommits: true, branch: 'feat/x', base: 'main' };
  const base = { role: null, team, gitCfg, git: state, planGate: true };
  assert.match(checkWrite({ ...base, rel: 'src/a.ts', approved: false }), /needs an approved plan/);
  assert.equal(checkWrite({ ...base, rel: 'spec/features/a.md', approved: false }), null);
  assert.equal(checkWrite({ ...base, rel: 'src/a.ts', approved: true }), null);
  assert.match(checkWrite({ ...base, rel: 'src/a.ts', approved: true, git: { ...state, branch: 'main' } }), /base branch/);
});

test('toml rendering and the toml-tables strategy keep user tables', (t) => {
  assert.equal(renderToml({ name: 'scout', model: 'm', nested: { a: 1 } }), 'name = "scout"\nmodel = "m"\n\n[nested]\na = 1');
  const table = tomlTable('mcp_servers.context7', { url: 'https://x', env_http_headers: { KEY: 'KEY' } });
  assert.equal(table.text, '[mcp_servers.context7]\nurl = "https://x"\n\n[mcp_servers.context7.env_http_headers]\nKEY = "KEY"\n');
  assert.ok(hasTable('model = "x"\n\n[mcp_servers.context7]\nurl = "u"\n', 'mcp_servers.context7'));

  const dir = tempDir(t);
  mkdirSync(join(dir, '.codex'));
  writeFileSync(join(dir, '.codex/config.toml'), 'model = "mine"\n\n[mcp_servers.github]\nurl = "https://mine"\n');
  const entry = { path: '.codex/config.toml', strategy: 'toml-tables', content: [tomlTable('mcp_servers.github', { url: 'https://ours' }), tomlTable('mcp_servers.playwright', { command: 'npx' })] };
  assert.equal(applyPlan(dir, [entry], {})[0].action, 'merged');
  const text = readFileSync(join(dir, '.codex/config.toml'), 'utf8');
  assert.match(text, /url = "https:\/\/mine"/);
  assert.doesNotMatch(text, /https:\/\/ours/);
  assert.match(text, /\[mcp_servers\.playwright\]\ncommand = "npx"/);
  assert.equal(applyPlan(dir, [entry], {})[0].action, 'unchanged');
});

test('adapters load from the folder with claude first', () => {
  assert.equal(ADAPTERS[0].id, 'claude');
  for (const adapter of ADAPTERS) {
    for (const key of ['id', 'label', 'detect', 'plan', 'generatedPrefixes']) assert.ok(key in adapter, `${adapter.id}.${key}`);
  }
  assert.deepEqual(envRef('Bearer ${GITHUB_PERSONAL_ACCESS_TOKEN}'), { name: 'GITHUB_PERSONAL_ACCESS_TOKEN', prefix: 'Bearer ', suffix: '' });
  assert.equal(hookCommand('guard.mjs', 'codex'), 'node ".agents/hooks/guard.mjs" --tool codex');
});

test('hooks run for a non-claude tool with the plan gate', (t) => {
  const dir = gitRepo(t);
  assert.equal(cli(['init', '--yes', '--case', '1', '--dir', dir]).status, 0);
  git(dir, 'add', '-A');
  git(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'setup');
  git(dir, 'switch', '-q', '-c', 'feat/a');
  const patch = (file) => ({ tool_name: 'apply_patch', tool_input: { command: `*** Begin Patch\n*** Add File: ${file}\n+x\n*** End Patch` } });
  const codex = ['--tool', 'codex'];

  const blocked = runHook(dir, 'guard.mjs', patch('src/app.ts'), {}, codex);
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /needs an approved plan/);
  assert.equal(runHook(dir, 'guard.mjs', patch('spec/features/a.md'), {}, codex).status, 0);

  mkdirSync(join(dir, 'spec/plans'), { recursive: true });
  writeFileSync(join(dir, 'spec/plans/feat-a.md'), '# A\n\nStatus: awaiting-approval\n');
  const forged = runHook(dir, 'guard.mjs', { tool_name: 'replace', tool_input: { file_path: join(dir, 'spec/plans/feat-a.md'), old_string: 'awaiting-approval', new_string: 'approved' } }, {}, ['--tool', 'gemini']);
  assert.equal(forged.status, 2);

  const approved = runHook(dir, 'approve.mjs', { prompt: 'approve' }, {}, ['--tool', 'gemini']);
  assert.match(JSON.parse(approved.stdout).systemMessage, /approved spec\/plans\/feat-a\.md/);
  assert.equal(runHook(dir, 'guard.mjs', patch('src/app.ts'), {}, codex).status, 0);
});
