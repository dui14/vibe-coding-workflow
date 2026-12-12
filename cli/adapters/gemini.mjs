import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { commandExists } from '../detect.mjs';
import { readJsonFile } from '../fsx.mjs';
import {
  renderFrontmatter,
  loadTeam,
  modelsFor,
  roleSettings,
  modelForTier,
  agentSources,
  selectedServers,
  hookCommand,
  HOOK_SCRIPTS
} from './_shared.mjs';

const TOOL = 'gemini';
const WRITE_MATCHER = 'write_file|replace';
const HOOK_TIMEOUT_MS = 30000;
const VERIFY_TIMEOUT_MS = 600000;
const MAIN_ROLE = 'orchestrator';
const CONTEXT_FILES = ['AGENTS.md', 'GEMINI.md'];

const hook = (name, script, timeout = HOOK_TIMEOUT_MS) => ({
  name,
  type: 'command',
  command: hookCommand(script, TOOL),
  timeout
});

export function serverName(name) {
  return name.replace(/_/g, '-');
}

export function geminiMcpServers(registry, selected = []) {
  const servers = {};
  for (const [name, server] of selectedServers(registry, selected)) {
    if (server.type === 'http') {
      servers[serverName(name)] = server.headers ? { httpUrl: server.url, headers: server.headers } : { httpUrl: server.url };
      continue;
    }
    const entry = { command: server.command, args: server.args || [] };
    if (server.env?.length) entry.env = Object.fromEntries(server.env.map((variable) => [variable, `\${${variable}}`]));
    servers[serverName(name)] = entry;
  }
  return servers;
}

export function geminiSettings(registry, selected) {
  return {
    context: { fileName: CONTEXT_FILES },
    mcpServers: geminiMcpServers(registry, selected),
    hooks: {
      BeforeTool: [{ matcher: WRITE_MATCHER, hooks: [hook('vibe-guard', HOOK_SCRIPTS.guard)] }],
      BeforeAgent: [{ hooks: [hook('vibe-approve', HOOK_SCRIPTS.approve)] }],
      AfterAgent: [{ hooks: [hook('vibe-verify', HOOK_SCRIPTS.verify, VERIFY_TIMEOUT_MS)] }]
    }
  };
}

export function geminiAgentFiles(root, team, models) {
  return agentSources(root)
    .filter(({ name }) => name !== MAIN_ROLE)
    .map(({ name, description, body }) => {
      const fields = [['name', name], ['description', JSON.stringify(description)], ['kind', 'local']];
      const model = modelForTier(models, roleSettings(team, name).tier);
      if (model) fields.push(['model', model]);
      return { path: `.gemini/agents/${name}.md`, content: renderFrontmatter(fields, body), strategy: 'generated' };
    });
}

const gemini = {
  id: TOOL,
  label: 'Gemini CLI',
  order: 30,
  defaultModels: {},
  jsonFiles: ['.gemini/settings.json'],
  detect(dir) {
    return commandExists('gemini') || existsSync(join(dir, '.gemini')) || existsSync(join(dir, 'GEMINI.md'));
  },
  plan(root, { manifest, registry }) {
    return [
      { path: '.gemini/settings.json', content: geminiSettings(registry.mcp, manifest.mcp), strategy: 'json-merge' },
      ...geminiAgentFiles(root, loadTeam(root), modelsFor(root, gemini))
    ];
  },
  doctor(root) {
    const fileName = readJsonFile(join(root, '.gemini', 'settings.json'), {})?.context?.fileName;
    const names = Array.isArray(fileName) ? fileName : [fileName];
    const checks = names.includes('AGENTS.md')
      ? []
      : [['warn', `Gemini CLI: context.fileName in .gemini/settings.json is ${JSON.stringify(fileName ?? null)} and does not include AGENTS.md; add it so Gemini loads the shared rules`]];
    return [
      ...checks,
      ['info', 'Gemini CLI: trust the project hooks in .gemini/settings.json when Gemini asks, or the plan gate and verify hooks do not run'],
      ['info', 'Gemini CLI: free-tier users were moved to Antigravity CLI on 2026-06-18; use a paid or API-key Gemini CLI login, or Antigravity CLI instead']
    ];
  },
  generatedPrefixes: ['.gemini/agents/']
};

export { gemini };
export default gemini;
