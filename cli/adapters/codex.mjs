import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { commandExists } from '../detect.mjs';
import { renderToml, tomlTable } from '../toml.mjs';
import {
  loadTeam,
  modelsFor,
  roleSettings,
  modelForTier,
  agentSources,
  selectedServers,
  envRef,
  hookCommand,
  HOOK_SCRIPTS
} from './_shared.mjs';

const MAIN_ROLE = 'orchestrator';
const EFFORTS = ['low', 'medium', 'high'];

const hook = (script, timeout = 30) => ({ type: 'command', command: hookCommand(script, 'codex'), timeout });

export function httpServer(server) {
  const table = { url: server.url };
  const literal = {};
  const fromEnv = {};
  for (const [name, value] of Object.entries(server.headers || {})) {
    const ref = envRef(value);
    if (!ref) literal[name] = value;
    else if (name.toLowerCase() === 'authorization' && ref.prefix === 'Bearer ' && !ref.suffix) table.bearer_token_env_var = ref.name;
    else if (!ref.prefix && !ref.suffix) fromEnv[name] = ref.name;
  }
  if (Object.keys(literal).length) table.http_headers = literal;
  if (Object.keys(fromEnv).length) table.env_http_headers = fromEnv;
  return table;
}

export function mcpTables(registry, selected = []) {
  return selectedServers(registry, selected).map(([name, server]) => tomlTable(
    `mcp_servers.${name}`,
    server.type === 'http' ? httpServer(server) : { command: server.command, args: server.args || [] }
  ));
}

export function effortFor(effort) {
  if (EFFORTS.includes(effort)) return effort;
  return effort === 'minimal' ? 'low' : 'high';
}

export function agentToml(source, role, models) {
  const model = modelForTier(models, role.tier);
  return `${renderToml({
    name: source.name,
    description: source.description,
    ...(model ? { model } : {}),
    model_reasoning_effort: effortFor(role.effort),
    developer_instructions: source.body
  })}\n`;
}

function agentFiles(root, team, models) {
  return agentSources(root)
    .filter((source) => source.name !== MAIN_ROLE)
    .map((source) => ({
      path: `.codex/agents/${source.name}.toml`,
      content: agentToml(source, roleSettings(team, source.name), models),
      strategy: 'generated'
    }));
}

export function hooksConfig() {
  return {
    hooks: {
      PreToolUse: [{ hooks: [hook(HOOK_SCRIPTS.guard)] }],
      UserPromptSubmit: [{ hooks: [hook(HOOK_SCRIPTS.approve)] }],
      Stop: [{ hooks: [hook(HOOK_SCRIPTS.verify, 600)] }]
    }
  };
}

const codex = {
  id: 'codex',
  label: 'Codex CLI',
  order: 20,
  defaultModels: {},
  jsonFiles: ['.codex/hooks.json'],
  detect(dir) {
    return commandExists('codex') || existsSync(join(dir, '.codex'));
  },
  plan(root, { manifest, registry }) {
    const team = loadTeam(root);
    const models = modelsFor(root, codex);
    return [
      { path: '.codex/config.toml', content: mcpTables(registry.mcp, manifest.mcp), strategy: 'toml-tables' },
      { path: '.codex/hooks.json', content: hooksConfig(), strategy: 'json-merge' },
      ...agentFiles(root, team, models)
    ];
  },
  doctor() {
    return [['info', 'Codex loads .codex/ only in a trusted project: trust this folder, then approve the hooks with /hooks']];
  },
  generatedPrefixes: ['.codex/agents/']
};

export { codex };
export default codex;
