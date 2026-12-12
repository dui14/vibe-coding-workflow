import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cli, gitRepo, git, runHook, summaryLine, ROOT } from './helpers.mjs';
import codex, { httpServer, mcpTables, agentToml, effortFor, hooksConfig } from '../cli/adapters/codex.mjs';
import { ADAPTERS } from '../cli/adapters/index.mjs';

const REGISTRY = JSON.parse(readFileSync(join(ROOT, 'registry', 'mcp.json'), 'utf8'));

function assertToml(text) {
  let inBlock = false;
  for (const line of text.split(/\r?\n/)) {
    const marks = (line.match(/'''/g) || []).length;
    if (inBlock) {
      if (marks % 2 === 1) inBlock = false;
      continue;
    }
    if (line.trim() === '') continue;
    if (/^\[[A-Za-z0-9_.-]+\]$/.test(line)) continue;
    const pair = /^[A-Za-z0-9_-]+ = (.+)$/.exec(line);
    assert.ok(pair, `not TOML: ${line}`);
    if (pair[1] === "'''") {
      inBlock = true;
      continue;
    }
    assert.match(pair[1], /^(".*"|\[.*\]|true|false|-?\d+)$/, `bad value: ${line}`);
  }
  assert.equal(inBlock, false, 'unterminated multi-line string');
}

test('codex adapter is registered after claude', () => {
  assert.ok(ADAPTERS.some((adapter) => adapter.id === 'codex'));
  assert.equal(codex.label, 'Codex CLI');
  assert.deepEqual(codex.generatedPrefixes, ['.codex/agents/']);
  assert.deepEqual(codex.jsonFiles, ['.codex/hooks.json']);
  assert.deepEqual(codex.defaultModels, {});
  assert.equal(codex.doctor('.')[0][0], 'info');
  assert.match(codex.doctor('.')[0][1], /\/hooks/);
});

test('mcp servers translate to codex tables', () => {
  assert.deepEqual(httpServer(REGISTRY.github), { url: REGISTRY.github.url, bearer_token_env_var: 'GITHUB_PERSONAL_ACCESS_TOKEN' });
  assert.deepEqual(httpServer(REGISTRY.context7), { url: REGISTRY.context7.url, env_http_headers: { CONTEXT7_API_KEY: 'CONTEXT7_API_KEY' } });
  assert.deepEqual(httpServer({ url: 'https://x', headers: { 'X-Team': 'core' } }), { url: 'https://x', http_headers: { 'X-Team': 'core' } });
  const tables = mcpTables(REGISTRY, ['context7', 'github', 'playwright', 'missing']);
  assert.deepEqual(tables.map((table) => table.header), ['mcp_servers.context7', 'mcp_servers.github', 'mcp_servers.playwright']);
  assert.equal(tables[2].text, '[mcp_servers.playwright]\ncommand = "npx"\nargs = ["@playwright/mcp@latest"]\n');
  assert.match(tables[1].text, /bearer_token_env_var = "GITHUB_PERSONAL_ACCESS_TOKEN"/);
  assert.doesNotMatch(tables.map((table) => table.text).join(''), /\$\{/);
  assertToml(tables.map((table) => table.text).join('\n'));
});

test('roles render as codex agent toml', () => {
  const source = { name: 'scout', description: 'Finds "things".', body: '\nYou are the scout.\n\n## Rules\n\n- Read only.\n' };
  const text = agentToml(source, { tier: 'fast', effort: 'low' }, { fast: 'gpt-mini' });
  assert.match(text, /^name = "scout"\ndescription = "Finds \\"things\\"."\nmodel = "gpt-mini"\nmodel_reasoning_effort = "low"\n/);
  assert.match(text, /developer_instructions = '''\n/);
  assert.match(text, /You are the scout\./);
  assertToml(text);
  assert.doesNotMatch(agentToml(source, { tier: 'default', effort: 'medium' }, {}), /^model = /m);
  assert.equal(effortFor('max'), 'high');
  assert.equal(effortFor('medium'), 'medium');
});

test('hooks config sends every tool to the guard', () => {
  const { hooks } = hooksConfig();
  assert.equal(hooks.PreToolUse[0].matcher, undefined);
  assert.equal(hooks.PreToolUse[0].hooks[0].command, 'node ".agents/hooks/guard.mjs" --tool codex');
  assert.match(hooks.UserPromptSubmit[0].hooks[0].command, /approve\.mjs" --tool codex$/);
  assert.match(hooks.Stop[0].hooks[0].command, /verify\.mjs" --tool codex$/);
});

test('init with codex writes config, agents, and hooks idempotently', (t) => {
  const dir = gitRepo(t);
  const args = ['init', '--yes', '--agents', 'codex', '--case', '1', '--dir', dir];
  const first = cli(args);
  assert.equal(first.status, 0, first.stderr);

  const hooks = JSON.parse(readFileSync(join(dir, '.codex/hooks.json'), 'utf8'));
  assert.ok(hooks.hooks.PreToolUse && hooks.hooks.UserPromptSubmit && hooks.hooks.Stop);
  const manifest = JSON.parse(readFileSync(join(dir, '.agents/manifest.json'), 'utf8'));
  assert.ok(manifest.mcp.length > 0);
  const config = readFileSync(join(dir, '.codex/config.toml'), 'utf8');  for (const name of manifest.mcp) assert.match(config, new RegExp(`^\\[mcp_servers\\.${name}\\]$`, 'm'));
  assertToml(config);
  assert.doesNotMatch(config, /^model = /m);

  const agents = readdirSync(join(dir, '.codex/agents')).sort();
  assert.deepEqual(agents, ['builder.toml', 'planner.toml', 'reviewer.toml', 'scout.toml', 'worker.toml']);
  for (const file of agents) {
    const text = readFileSync(join(dir, '.codex/agents', file), 'utf8');
    assert.match(text, /developer_instructions = '''/);
    assertToml(text);
  }
  assert.equal(existsSync(join(dir, '.codex/skills')), false);

  const second = cli(args);
  assert.equal(second.status, 0, second.stderr);
  for (const label of ['Core', 'Adapters']) {
    const counts = summaryLine(second.stdout, label);
    assert.equal(counts.created + counts.updated + counts.merged + counts.removed, 0, `${label}: ${second.stdout}`);
  }
  const doctor = cli(['doctor', '--dir', dir]);
  assert.equal(doctor.status, 0, doctor.stdout);
  assert.match(doctor.stdout, /trusted project/);
});

test('init keeps the user codex config', (t) => {
  const dir = gitRepo(t);
  mkdirSync(join(dir, '.codex'));
  const user = 'model = "x"\n\n[mcp_servers.github]\nurl = "https://mine"\n';
  writeFileSync(join(dir, '.codex/config.toml'), user);
  const result = cli(['init', '--yes', '--agents', 'codex', '--case', '1', '--mcp', 'github,playwright', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  const text = readFileSync(join(dir, '.codex/config.toml'), 'utf8');
  assert.ok(text.startsWith(user));
  assert.equal(text.match(/\[mcp_servers\.github\]/g).length, 1);
  assert.doesNotMatch(text, /bearer_token_env_var/);
  assert.match(text, /\[mcp_servers\.playwright\]/);
  assertToml(text);
});

test('init with claude and codex together succeeds', (t) => {
  const dir = gitRepo(t);
  const result = cli(['init', '--yes', '--agents', 'claude,codex', '--case', '1', '--dir', dir]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(existsSync(join(dir, '.claude/settings.json')));
  assert.ok(existsSync(join(dir, '.codex/hooks.json')));
  assert.equal(cli(['doctor', '--dir', dir]).status, 0);
});

test('codex guard blocks a patch before plan approval', (t) => {
  const dir = gitRepo(t);
  assert.equal(cli(['init', '--yes', '--agents', 'codex', '--case', '1', '--dir', dir]).status, 0);
  git(dir, 'add', '-A');
  git(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'setup');
  git(dir, 'switch', '-q', '-c', 'feat/a');
  const input = { tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Add File: src/a.ts\n+x\n*** End Patch' } };
  const blocked = runHook(dir, 'guard.mjs', input, {}, ['--tool', 'codex']);
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /approved plan/);
  assert.equal(runHook(dir, 'guard.mjs', { tool_name: 'shell', tool_input: { command: ['ls'] } }, {}, ['--tool', 'codex']).status, 0);
});
