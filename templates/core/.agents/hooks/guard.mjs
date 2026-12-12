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
  planGateActive,
  hasApprovedPlan,
  applyEdit,
  checkPlanEdit,
  checkWrite,
  matchesAny,
  deny
} from './lib.mjs';

const input = await readInput();
if (input.files.length === 0) process.exit(0);

const root = projectRoot(input);
const { team, gitCfg } = loadConfig(root);
const plansRoot = mainRoot(root);
const plansDir = team.approval?.plansDir || 'spec/plans';
const approved = hasApprovedPlan(plansRoot, plansDir);
const role = resolveRole(input, team);
const planGate = planGateActive(input, team);

for (const file of input.files) {
  const absolute = isAbsolute(file) ? file : resolve(input.cwd || root, file);
  const workRoot = workRootFor(absolute, root);
  const rel = relativeInside(workRoot, absolute);

  if (rel !== null && matchesAny(rel, [`${plansDir}/*.md`])) {
    const current = existsSync(absolute) ? readFileSync(absolute, 'utf8') : '';
    const reason = checkPlanEdit({ current, next: applyEdit(current, input.tool_name, input.tool_input) });
    if (reason) deny(reason);
  }

  const reason = checkWrite({ rel, role, team, gitCfg, git: gitState(workRoot, gitCfg), approved, planGate });
  if (reason) deny(reason);
}
