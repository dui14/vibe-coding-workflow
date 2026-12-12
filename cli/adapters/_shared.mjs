import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { walk, readJsonFile } from '../fsx.mjs';

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const ENV_REF = /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/;

export const HOOK_SCRIPTS = { guard: 'guard.mjs', approve: 'approve.mjs', verify: 'verify.mjs', dispatch: 'dispatch.mjs' };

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

export function renderFrontmatter(fields, body) {
  return `---\n${fields.map(([key, value]) => `${key}: ${value}`).join('\n')}\n---\n${body}`;
}

export function fieldValue(fields, key) {
  return fields.find(([name]) => name === key)?.[1];
}

export function listValue(value = '') {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

export function loadTeam(root) {
  return readJsonFile(join(root, '.agents', 'team.json'), { roles: {} });
}

export function modelsFor(root, adapter) {
  const user = readJsonFile(join(root, '.agents', 'models.json'), {})[adapter.id] || {};
  return { ...(adapter.defaultModels || {}), ...user };
}

export function roleSettings(team, name) {
  const role = team.roles?.[name] || {};
  return {
    tier: role.tier || 'default',
    effort: role.effort || team.defaults?.effort || 'medium',
    writes: role.writes || [],
    deny: role.deny || [],
    needsApproval: Boolean(role.needsApproval)
  };
}

export function modelForTier(models, tier) {
  if (tier === 'inherit') return null;
  return models[tier] || null;
}

export function agentSources(root) {
  const dir = join(root, '.agents', 'agents');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((file) => {
      const { fields, body } = parseFrontmatter(readFileSync(join(dir, file), 'utf8'));
      return { name: file.slice(0, -3), fields, body, description: fieldValue(fields, 'description') || '' };
    });
}

export function copySkills(root, prefix) {
  const dir = join(root, '.agents', 'skills');
  return walk(dir).map((rel) => ({
    path: `${prefix}${rel}`,
    content: readFileSync(join(dir, rel)),
    strategy: 'generated'
  }));
}

export function selectedServers(registry, selected = []) {
  return selected.filter((name) => registry[name]).map((name) => [name, registry[name]]);
}

export function envRef(value = '') {
  const match = ENV_REF.exec(value);
  return match ? { name: match[1], prefix: value.slice(0, match.index), suffix: value.slice(match.index + match[0].length) } : null;
}

export function standardMcpServers(registry, selected = []) {
  const servers = {};
  for (const [name, server] of selectedServers(registry, selected)) {
    servers[name] = server.type === 'http'
      ? { type: 'http', url: server.url, headers: server.headers }
      : { type: 'stdio', command: server.command, args: server.args };
  }
  return servers;
}

export function hookCommand(script, tool, root = '.') {
  const base = root === '.' ? '.agents/hooks' : `${root}/.agents/hooks`;
  return tool === 'claude' ? `node "${base}/${script}"` : `node "${base}/${script}" --tool ${tool}`;
}

export function roleModeNote(name) {
  return `This file is generated from .agents/agents/${name}.md by vibe-coding-workflow sync. Edit the source, then run sync.`;
}
