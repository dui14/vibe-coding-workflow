import { existsSync, readFileSync } from 'node:fs';
import { resolve, isAbsolute } from 'node:path';
import {
  readInput,
  projectRoot,
  loadConfig,
  relativeInside,
  workRootFor,
  gitState,
  mainRoot,
  resolveRole,
  hasApprovedPlan,
  applyEdit,
  checkPlanEdit,
  checkWrite,
  matchesAny,
  deny
} from './lib.mjs';

const input = await readInput();
const toolInput = input.tool_input || {};
const file = toolInput.file_path || toolInput.notebook_path;
if (!file) process.exit(0);

const root = projectRoot(input);
const { team, gitCfg } = loadConfig(root);
const absolute = isAbsolute(file) ? file : resolve(root, file);
const workRoot = workRootFor(absolute, root);
const rel = relativeInside(workRoot, absolute);
const plansRoot = mainRoot(root);
const plansDir = team.approval?.plansDir || 'spec/plans';

if (rel !== null && matchesAny(rel, [`${plansDir}/*.md`])) {
  const current = existsSync(absolute) ? readFileSync(absolute, 'utf8') : '';
  const reason = checkPlanEdit({ current, next: applyEdit(current, input.tool_name, toolInput) });
  if (reason) deny(reason);
}

const reason = checkWrite({
  rel,
  role: resolveRole(input, team),
  team,
  gitCfg,
  git: gitState(workRoot, gitCfg),
  approved: hasApprovedPlan(plansRoot, plansDir)
});
if (reason) deny(reason);
