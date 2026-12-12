import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { commandExists } from '../detect.mjs';
import {
  parseFrontmatter,
  renderFrontmatter,
  loadTeam,
  modelsFor,
  roleSettings,
  agentSources,
  copySkills,
  standardMcpServers,
  hookCommand,
  HOOK_SCRIPTS
} from './_shared.mjs';

const HOOK_ROOT = '$CLAUDE_PROJECT_DIR';
const WRITE_MATCHER = 'Edit|Write|MultiEdit|NotebookEdit';
const DISPATCH_MATCHER = 'Agent';

export { parseFrontmatter };

const hook = (script) => ({ type: 'command', command: hookCommand(script, 'claude', HOOK_ROOT) });

export function settingsFor(team, models) {
  const settings = {
    model: models.strong || 'opus',
    effortLevel: team.defaults?.effort || 'medium',
    hooks: {
      UserPromptSubmit: [{ hooks: [hook(HOOK_SCRIPTS.approve)] }],
      PreToolUse: [
        { matcher: WRITE_MATCHER, hooks: [hook(HOOK_SCRIPTS.guard)] },
        { matcher: DISPATCH_MATCHER, hooks: [hook(HOOK_SCRIPTS.dispatch)] }
      ],
      Stop: [{ hooks: [hook(HOOK_SCRIPTS.verify)] }]
    }
  };
  if (team.orchestratorOnly) settings.agent = 'orchestrator';
  return settings;
}

export const mcpServersFor = standardMcpServers;

function agentFiles(root, team, models) {
  return agentSources(root).map(({ name, fields, body }) => {
    const role = roleSettings(team, name);
    const kept = fields.filter(([key]) => key !== 'model' && key !== 'effort');
    kept.push(['model', role.tier === 'inherit' ? 'inherit' : models[role.tier] || role.tier]);
    kept.push(['effort', role.effort]);
    return { path: `.claude/agents/${name}.md`, content: renderFrontmatter(kept, body), strategy: 'generated' };
  });
}

const claude = {
  id: 'claude',
  label: 'Claude Code',
  order: 0,
  defaultModels: { strong: 'opus', default: 'sonnet', fast: 'haiku' },
  jsonFiles: ['.claude/settings.json', '.mcp.json'],
  detect(dir) {
    return commandExists('claude') || existsSync(join(dir, '.claude')) || existsSync(join(dir, 'CLAUDE.md'));
  },
  plan(root, { manifest, registry }) {
    const team = loadTeam(root);
    const models = modelsFor(root, claude);
    return [
      { path: 'CLAUDE.md', content: ['@AGENTS.md'], strategy: 'append-lines' },
      { path: '.claude/settings.json', content: settingsFor(team, models), strategy: 'json-merge' },
      { path: '.mcp.json', content: { mcpServers: standardMcpServers(registry.mcp, manifest.mcp) }, strategy: 'json-merge' },
      ...agentFiles(root, team, models),
      ...copySkills(root, '.claude/skills/')
    ];
  },
  generatedPrefixes: ['.claude/agents/', '.claude/skills/']
};

export { claude };
export default claude;
