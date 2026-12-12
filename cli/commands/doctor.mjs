import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { MIN_NODE_MAJOR } from '../paths.mjs';
import { hash, readJsonFile } from '../fsx.mjs';
import { readManifest } from '../manifest.mjs';
import { loadRegistry } from '../registry.mjs';
import { commandExists } from '../detect.mjs';
import { isGitRepo, hooksPath } from '../git.mjs';
import { parseFrontmatter, modelsFor } from '../adapters/_shared.mjs';
import { adapterById } from '../adapters/index.mjs';
import { missingUiSkills } from '../core.mjs';
import { out } from '../report.mjs';

const CONFIG_FILES = ['.agents/team.json', '.agents/models.json', '.agents/git.json', '.agents/project.json'];
const HOOK_SCRIPTS = ['lib.mjs', 'guard.mjs', 'dispatch.mjs', 'approve.mjs', 'verify.mjs', 'protect-base.mjs'];
const GITHOOKS_DIR = '.githooks';

function checkJson(root, path, checks) {
  const abs = join(root, path);
  if (!existsSync(abs)) return checks.push(['fail', `${path} is missing`]);
  try {
    JSON.parse(readFileSync(abs, 'utf8'));
  } catch (error) {
    checks.push(['fail', `${path} is not valid JSON: ${error.message}`]);
  }
}

function checkSkills(root, checks) {
  const dir = join(root, '.agents', 'skills');
  if (!existsSync(dir)) return checks.push(['fail', '.agents/skills is missing']);
  for (const name of readdirSync(dir)) {
    const file = join(dir, name, 'SKILL.md');
    if (!existsSync(file)) {
      checks.push(['fail', `.agents/skills/${name} has no SKILL.md`]);
      continue;
    }
    const text = readFileSync(file, 'utf8');
    const keys = parseFrontmatter(text).fields.map(([key]) => key);
    if (!text.trim()) checks.push(['fail', `.agents/skills/${name}/SKILL.md is empty`]);
    else if (!keys.includes('name') || !keys.includes('description')) checks.push(['fail', `.agents/skills/${name}/SKILL.md needs name and description in frontmatter`]);
  }
}

function checkTeam(root, adapters, checks) {
  const team = readJsonFile(join(root, '.agents', 'team.json'), null);
  if (!team) return;
  const tiersFor = new Map(adapters.map((adapter) => [adapter, modelsFor(root, adapter)]));
  for (const [adapter, tiers] of tiersFor) {
    if (!Object.keys(tiers).length) checks.push(['info', `${adapter.label} uses its default model for every role; set tiers in .agents/models.json under "${adapter.id}" to choose`]);
  }
  for (const [role, spec] of Object.entries(team.roles || {})) {
    if (!existsSync(join(root, '.agents', 'agents', `${role}.md`))) checks.push(['fail', `Role "${role}" has no .agents/agents/${role}.md`]);
    for (const [adapter, tiers] of tiersFor) {
      if (!Object.keys(tiers).length) continue;
      if (spec.tier && spec.tier !== 'inherit' && !tiers[spec.tier]) checks.push(['warn', `No ${adapter.label} model for tier "${spec.tier}" (role ${role}); set it in .agents/models.json under "${adapter.id}" or the tool's default model is used`]);
    }
  }
}

function checkDrift(root, manifest, adapters, checks) {
  const prefixes = adapters.flatMap((adapter) => adapter.generatedPrefixes);
  const generated = (path) => prefixes.some((prefix) => path.startsWith(prefix));
  for (const [path, recorded] of Object.entries(manifest.files)) {
    const abs = join(root, path);
    if (!existsSync(abs)) {
      if (generated(path)) checks.push(['warn', `${path} is missing; run sync`]);
      continue;
    }
    if (generated(path) && hash(readFileSync(abs)) !== recorded) {
      checks.push(['warn', `${path} was edited by hand; sync will not overwrite it`]);
    }
  }
}

function checkContext(root, checks) {
  const dir = join(root, 'ai-context');
  if (!existsSync(dir)) return checks.push(['fail', 'ai-context/ is missing']);
  const files = readdirSync(dir).filter((name) => name.endsWith('.md'));
  const empty = files.filter((name) => !readFileSync(join(dir, name), 'utf8').trim());
  if (empty.length === files.length) checks.push(['info', 'Context is empty: run bootstrap (Case 1) or onboard-codebase (Case 2/3)']);
  const project = readJsonFile(join(root, '.agents', 'project.json'), {});
  if (!project.verify?.commands?.length) checks.push(['info', 'No verify.commands in .agents/project.json yet; the stop hook does nothing until bootstrap sets them']);
}

export async function runDoctor(args) {
  const root = resolve(args.dir || process.cwd());
  const checks = [];
  const major = Number(process.versions.node.split('.')[0]);
  if (major < MIN_NODE_MAJOR) checks.push(['fail', `Node ${process.versions.node} found; ${MIN_NODE_MAJOR}+ required`]);

  const manifest = readManifest(root);
  if (!manifest) {
    out('fail  .agents/manifest.json not found. Run init first.');
    return 1;
  }
  const registry = loadRegistry();
  CONFIG_FILES.forEach((path) => checkJson(root, path, checks));
  const adapters = manifest.agents.map(adapterById);
  adapters.forEach((adapter) => (adapter.jsonFiles || []).forEach((path) => checkJson(root, path, checks)));
  checkSkills(root, checks);
  checkTeam(root, adapters, checks);
  checkDrift(root, manifest, adapters, checks);
  for (const adapter of adapters) if (adapter.doctor) checks.push(...adapter.doctor(root, { manifest, registry }));
  checkContext(root, checks);

  for (const script of HOOK_SCRIPTS) {
    if (!existsSync(join(root, '.agents', 'hooks', script))) checks.push(['fail', `.agents/hooks/${script} is missing`]);
  }
  if (!isGitRepo(root)) checks.push(['warn', 'Not a git repository; base-branch protection is inactive']);
  else if (hooksPath(root) !== GITHOOKS_DIR) checks.push(['warn', `core.hooksPath is not ${GITHOOKS_DIR}; run: git config core.hooksPath ${GITHOOKS_DIR}`]);

  for (const name of manifest.mcp) {
    const server = registry.mcp[name];
    if (!server) continue;
    for (const variable of server.env || []) {
      if (!process.env[variable]) checks.push(['warn', `MCP ${name}: environment variable ${variable} is not set`]);
    }
    if (server.type === 'stdio' && !commandExists(server.command)) checks.push(['warn', `MCP ${name}: command "${server.command}" not found${server.requires ? `; install: ${server.requires}` : ''}`]);
  }
  for (const skill of missingUiSkills(root, registry.cases, manifest.ui)) {
    checks.push(['info', `UI skill ${skill.name} is not installed; run: ${skill.install}`]);
  }
  for (const tool of registry.cases.cases[manifest.case]?.tools || []) {
    if (!commandExists(tool)) checks.push(['info', `CLI ${tool} not found (used by case ${manifest.case} skills)`]);
  }

  const failures = checks.filter(([level]) => level === 'fail').length;
  const warnings = checks.filter(([level]) => level === 'warn').length;
  for (const [level, message] of checks) out(`${level.padEnd(5)} ${message}`);
  out(`${failures} failed, ${warnings} warnings, ${checks.length - failures - warnings} info`);
  return failures > 0 ? 1 : 0;
}
