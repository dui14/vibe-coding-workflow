import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { commandExists } from '../detect.mjs';
import {
  renderFrontmatter,
  fieldValue,
  listValue,
  loadTeam,
  modelsFor,
  roleSettings,
  modelForTier,
  agentSources,
  copySkills,
  standardMcpServers,
  hookCommand,
  HOOK_SCRIPTS
} from './_shared.mjs';

const HOOKS_FILE = '.github/hooks/vibe-coding-workflow.json';
const INSTRUCTIONS_FILE = '.github/copilot-instructions.md';
const HOOK_TIMEOUT_SEC = 30;
const VERIFY_TIMEOUT_SEC = 600;

export const TOOL_ALIASES = ['read', 'search', 'edit', 'execute', 'agent', 'web', 'todo'];

const TOOL_MAP = {
  Read: ['read'],
  Grep: ['search'],
  Glob: ['search'],
  Write: ['edit'],
  Edit: ['edit'],
  MultiEdit: ['edit'],
  NotebookEdit: ['edit'],
  Bash: ['execute'],
  Agent: ['agent'],
  WebFetch: ['web'],
  WebSearch: ['web'],
  TodoWrite: ['todo']
};

const aliasesOf = (names) => new Set(names.flatMap((name) => TOOL_MAP[name] || []));

export function copilotTools(fields) {
  const allowed = fieldValue(fields, 'tools');
  if (allowed !== undefined) {
    const aliases = aliasesOf(listValue(allowed));
    return TOOL_ALIASES.filter((alias) => aliases.has(alias));
  }
  const disallowed = fieldValue(fields, 'disallowedTools');
  if (disallowed !== undefined) {
    const blocked = aliasesOf(listValue(disallowed));
    return TOOL_ALIASES.filter((alias) => !blocked.has(alias));
  }
  return null;
}

export function agentFrontmatter({ name, fields, description }, model) {
  const out = [['name', name], ['description', description]];
  const tools = copilotTools(fields);
  if (tools) out.push(['tools', `[${tools.map((tool) => `'${tool}'`).join(', ')}]`]);
  if (model) out.push(['model', model]);
  return out;
}

export function instructionLines(team) {
  const keyword = team.approval?.keyword || 'approve';
  return [
    '## vibe-coding-workflow',
    `Follow \`AGENTS.md\`: the workflow, the approval keyword \`${keyword}\`, the agent team, the git rules, and the context map.`,
    'Skills are in `.github/skills/`. Each role has a custom agent in `.github/agents/`.'
  ];
}

const hook = (script, timeoutSec = HOOK_TIMEOUT_SEC) => ({ type: 'command', command: hookCommand(script, 'copilot'), timeoutSec });

export function hooksConfig() {
  return {
    version: 1,
    hooks: {
      preToolUse: [hook(HOOK_SCRIPTS.guard)],
      userPromptSubmitted: [hook(HOOK_SCRIPTS.approve)],
      agentStop: [hook(HOOK_SCRIPTS.verify, VERIFY_TIMEOUT_SEC)]
    }
  };
}

function agentFiles(root, team, models) {
  return agentSources(root).map((source) => {
    const model = modelForTier(models, roleSettings(team, source.name).tier);
    return {
      path: `.github/agents/${source.name}.agent.md`,
      content: renderFrontmatter(agentFrontmatter(source, model), source.body),
      strategy: 'generated'
    };
  });
}

const copilot = {
  id: 'copilot',
  label: 'VS Code + GitHub Copilot',
  order: 10,
  defaultModels: {},
  jsonFiles: ['.mcp.json', HOOKS_FILE],
  detect(dir) {
    return existsSync(join(dir, INSTRUCTIONS_FILE))
      || existsSync(join(dir, '.github', 'agents'))
      || existsSync(join(dir, '.vscode'))
      || commandExists('code');
  },
  plan(root, { manifest, registry }) {
    const team = loadTeam(root);
    const models = modelsFor(root, copilot);
    return [
      { path: INSTRUCTIONS_FILE, content: instructionLines(team), strategy: 'append-lines' },
      { path: '.mcp.json', content: { mcpServers: standardMcpServers(registry.mcp, manifest.mcp) }, strategy: 'json-merge' },
      { path: HOOKS_FILE, content: `${JSON.stringify(hooksConfig(), null, 2)}\n`, strategy: 'generated' },
      ...agentFiles(root, team, models),
      ...copySkills(root, '.github/skills/')
    ];
  },
  doctor(root, { manifest } = {}) {
    const checks = [['info', 'Copilot hooks run only in a trusted folder with the chat.useHooks setting enabled']];
    const agents = manifest?.agents || [];
    if (agents.includes('claude') && agents.includes('copilot')) {
      checks.push(['warn', 'Copilot also runs the hooks in .claude/settings.json, which use $CLAUDE_PROJECT_DIR; verify both tools in a manual run']);
    }
    return checks;
  },
  generatedPrefixes: ['.github/agents/', '.github/skills/', HOOKS_FILE]
};

export { copilot };
export default copilot;
