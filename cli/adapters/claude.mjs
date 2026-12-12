import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { walk, readJsonFile } from '../fsx.mjs';
import { commandExists } from '../detect.mjs';

const HOOK_DIR = '$CLAUDE_PROJECT_DIR/.agents/hooks';
const WRITE_MATCHER = 'Edit|Write|MultiEdit|NotebookEdit';
const DISPATCH_MATCHER = 'Agent';
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

const hook = (script) => ({ type: 'command', command: `node "${HOOK_DIR}/${script}"` });

export function parseFrontmatter(text) {
  const match = FRONTMATTER.exec(text);
  if (!match) return { fields: [], body: text };
  const fields = match[1]
    .split(/\r?\n/)
    .map((line) => /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line))
    .filter(Boolean)
    .map(([, key, value]) => [key, value]);
  return { fields, body: match[2] };
}

function renderFrontmatter(fields, body) {
  return `---\n${fields.map(([key, value]) => `${key}: ${value}`).join('\n')}\n---\n${body}`;
}

export function settingsFor(team, models) {
  const settings = {
    model: models.strong || 'opus',
    effortLevel: team.defaults?.effort || 'medium',
    hooks: {
      UserPromptSubmit: [{ hooks: [hook('approve.mjs')] }],
      PreToolUse: [
        { matcher: WRITE_MATCHER, hooks: [hook('guard.mjs')] },
        { matcher: DISPATCH_MATCHER, hooks: [hook('dispatch.mjs')] }
      ],
      Stop: [{ hooks: [hook('verify.mjs')] }]
    }
  };
  if (team.orchestratorOnly) settings.agent = 'orchestrator';
  return settings;
}

export function mcpServersFor(registry, selected = []) {
  const servers = {};
  for (const name of selected) {
    const server = registry[name];
    if (!server) continue;
    servers[name] = server.type === 'http'
      ? { type: 'http', url: server.url, headers: server.headers }
      : { type: 'stdio', command: server.command, args: server.args };
  }
  return servers;
}

function agentFiles(root, team, models) {
  const dir = join(root, '.agents', 'agents');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => {
      const role = team.roles?.[name.slice(0, -3)] || {};
      const tier = role.tier || 'default';
      const { fields, body } = parseFrontmatter(readFileSync(join(dir, name), 'utf8'));
      const kept = fields.filter(([key]) => key !== 'model' && key !== 'effort');
      kept.push(['model', tier === 'inherit' ? 'inherit' : models[tier] || tier]);
      kept.push(['effort', role.effort || team.defaults?.effort || 'medium']);
      return { path: `.claude/agents/${name}`, content: renderFrontmatter(kept, body), strategy: 'generated' };
    });
}

function skillFiles(root) {
  const dir = join(root, '.agents', 'skills');
  return walk(dir).map((rel) => ({
    path: `.claude/skills/${rel}`,
    content: readFileSync(join(dir, rel)),
    strategy: 'generated'
  }));
}

export const claude = {
  id: 'claude',
  label: 'Claude Code',
  detect(dir) {
    return commandExists('claude') || existsSync(join(dir, '.claude')) || existsSync(join(dir, 'CLAUDE.md'));
  },
  plan(root, { manifest, registry }) {
    const team = readJsonFile(join(root, '.agents', 'team.json'), { roles: {} });
    const models = readJsonFile(join(root, '.agents', 'models.json'), {}).claude || {};
    return [
      { path: 'CLAUDE.md', content: ['@AGENTS.md'], strategy: 'append-lines' },
      { path: '.claude/settings.json', content: settingsFor(team, models), strategy: 'json-merge' },
      { path: '.mcp.json', content: { mcpServers: mcpServersFor(registry.mcp, manifest.mcp) }, strategy: 'json-merge' },
      ...agentFiles(root, team, models),
      ...skillFiles(root)
    ];
  },
  generatedPrefixes: ['.claude/agents/', '.claude/skills/']
};
