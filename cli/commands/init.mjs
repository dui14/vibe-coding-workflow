import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { TEMPLATE_CORE, PKG_VERSION } from '../paths.mjs';
import { applyPlan } from '../fsx.mjs';
import { loadRegistry } from '../registry.mjs';
import { readManifest, newManifest, writeManifest } from '../manifest.mjs';
import { buildCorePlan, missingUiSkills } from '../core.mjs';
import { detectAgents, detectCase } from '../detect.mjs';
import { ADAPTERS, adapterById } from '../adapters/index.mjs';
import { createPrompter, PromptCancelled } from '../prompt.mjs';
import { configureGitHooks, initRepo, isGitRepo } from '../git.mjs';
import { commandExists } from '../detect.mjs';
import { syncAdapters } from './sync.mjs';
import { out, printResults } from '../report.mjs';

const GITHOOKS_DIR = '.githooks';

function validateNames(kind, names, known) {
  const unknown = names.filter((name) => !known.includes(name));
  if (unknown.length) throw new Error(`Unknown ${kind}: ${unknown.join(', ')}. Available: ${known.join(', ')}.`);
  return names;
}

async function collectChoices(args, root, registry, existing, prompter) {
  const detected = detectAgents(ADAPTERS, root);
  const agents = args.agents ?? existing?.agents ?? await prompter.choose(
    'Which coding agent do you use?',
    ADAPTERS.map((adapter) => ({ value: adapter.id, label: adapter.label, hint: detected.includes(adapter.id) ? 'detected' : undefined })),
    detected.length ? detected : [ADAPTERS[0].id],
    { multi: true }
  );
  if (agents.length === 0) throw new Error('Select at least one agent.');
  agents.forEach(adapterById);

  const guess = detectCase(root);
  const caseId = String(args.case ?? existing?.case ?? (await prompter.choose(
    'Where does this project start?',
    Object.entries(registry.cases.cases).map(([value, item]) => ({ value, label: `Case ${value}: ${item.label}`, hint: value === guess ? 'detected' : undefined })),
    [guess]
  ))[0] ?? guess);
  if (!registry.cases.cases[caseId]) throw new Error(`Unknown case "${caseId}". Use 1, 2 or 3.`);

  const mcpNames = Object.keys(registry.mcp);
  const mcp = validateNames('MCP server', args.mcp ?? existing?.mcp ?? await prompter.choose(
    'MCP servers (keep 4-5):',
    mcpNames.map((name) => ({ value: name, label: name, hint: registry.mcp[name].description })),
    registry.cases.cases[caseId].mcp,
    { multi: true }
  ), mcpNames);

  const uiNames = Object.keys(registry.cases.uiSkills);
  const ui = validateNames('UI skill', args.ui ?? existing?.ui ?? await prompter.choose(
    'UI skills (optional, installed separately with npx skills):',
    uiNames.map((name) => ({ value: name, label: name, hint: registry.cases.uiSkills[name].description })),
    [],
    { multi: true }
  ), uiNames);

  const team = args.noTeam ? false : await prompter.confirm('Main session only plans and dispatches, never writes files?', true);
  return { agents, caseId, mcp, ui, team };
}

function teamOverride(team) {
  if (team) return {};
  const template = JSON.parse(readFileSync(join(TEMPLATE_CORE, '.agents', 'team.json'), 'utf8'));
  return { '.agents/team.json': `${JSON.stringify({ ...template, orchestratorOnly: false }, null, 2)}\n` };
}

function ensureGitRepo(root) {
  if (isGitRepo(root)) return;
  if (!commandExists('git')) {
    out('git is not installed. Install git, run "git init" here, then run this installer again to turn on branch protection.');
    return;
  }
  out(initRepo(root) ? 'Initialized a git repository (needed for branch protection).' : 'git init failed. Run "git init" here, then run this installer again.');
}

export function thirdPartyInstalls(root, choices, registry) {
  const installs = choices.mcp
    .filter((name) => registry.mcp[name].requires && !commandExists(registry.mcp[name].command))
    .map((name) => ({ command: registry.mcp[name].requires, why: `${name} MCP server` }));
  for (const skill of missingUiSkills(root, registry.cases, choices.ui)) installs.push({ command: skill.install, why: `${skill.name} UI skill` });
  return installs;
}

function printNextSteps(root, choices, registry) {
  const missingEnv = choices.mcp.flatMap((name) => registry.mcp[name].env || []).filter((name) => !process.env[name]);
  const installs = thirdPartyInstalls(root, choices, registry);
  out('');
  if (missingEnv.length) out(`Set these environment variables for MCP: ${missingEnv.join(', ')}`);
  if (installs.length) {
    out('Install these yourself (third-party, not bundled):');
    const width = Math.max(...installs.map((item) => item.command.length));
    for (const item of installs) out(`  ${item.command.padEnd(width)}  # ${item.why}`);
    if (installs.some((item) => item.why.endsWith('UI skill'))) out('  then run: npx dui14/vibe-coding-workflow sync');
  }
  out('Next:');
  if (choices.caseId === '1') out('  1. Describe your project in idea.md');
  out(`  ${choices.caseId === '1' ? '2' : '1'}. Open the project in your agent and ask: "${choices.caseId === '1' ? 'bootstrap this project' : 'onboard this codebase'}"`);
  out(`  ${choices.caseId === '1' ? '3' : '2'}. Review the context and specs it lists, then type: approve. It then builds feature by feature.`);
  out('  Check the setup any time: npx dui14/vibe-coding-workflow doctor');
}

export async function runInit(args) {
  const root = resolve(args.dir || process.cwd());
  if (!existsSync(root)) throw new Error(`Folder not found: ${root}`);
  const registry = loadRegistry();
  const existing = readManifest(root);
  const interactive = !args.yes && Boolean(process.stdin.isTTY);
  const prompter = createPrompter({ interactive });
  out(`vibe-coding-workflow ${PKG_VERSION}`);
  out(`Target: ${root}`);
  if (!interactive && !args.yes) out('No terminal detected, using defaults.');
  try {
    const choices = await collectChoices(args, root, registry, existing, prompter);
    out(`Agents: ${choices.agents.join(', ')} | Case ${choices.caseId} | MCP: ${choices.mcp.join(', ') || 'none'} | UI: ${choices.ui.join(', ') || 'none'} | Team gate: ${choices.team ? 'on' : 'off'}`);
    if (!args.dryRun && !(await prompter.confirm('Write files now?', true))) {
      out('Nothing written.');
      return 1;
    }
    if (!args.dryRun) ensureGitRepo(root);
    const manifest = existing ?? newManifest(choices);
    Object.assign(manifest, { agents: choices.agents, case: choices.caseId, mcp: choices.mcp, ui: choices.ui });
    const corePlan = buildCorePlan({ cases: registry.cases, caseId: choices.caseId, overrides: teamOverride(choices.team) });
    const coreResults = applyPlan(root, corePlan, manifest, { dryRun: args.dryRun });
    printResults(args.dryRun ? 'Core (dry run)' : 'Core', coreResults);
    if (args.dryRun) {
      out(`Adapters (dry run): ${choices.agents.join(', ')} are generated after the core is written.`);
      return 0;
    }
    printResults('Adapters', syncAdapters(root, manifest, registry));
    writeManifest(root, manifest);
    out(configureGitHooks(root, GITHOOKS_DIR));
    printNextSteps(root, choices, registry);
    return 0;
  } catch (error) {
    if (!(error instanceof PromptCancelled)) throw error;
    out('Cancelled. Nothing written.');
    return 1;
  } finally {
    prompter.close();
  }
}
