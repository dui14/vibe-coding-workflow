import { readFileSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { readInput, projectRoot, loadConfig, mainRoot, parseApproval, pendingPlan, setStatus, toPosix } from './lib.mjs';

const input = await readInput();
const root = projectRoot(input);
const { team } = loadConfig(root);
const keyword = team.approval?.keyword || 'approve';
const request = parseApproval(input.prompt, keyword);
if (!request) process.exit(0);

const plansRoot = mainRoot(root);
const plan = pendingPlan(plansRoot, team.approval?.plansDir || 'spec/plans', request.slug);
if (!plan) {
  process.stdout.write(`The user typed "${keyword}" but no plan is awaiting approval${request.slug ? ` with slug "${request.slug}"` : ''}. Tell the user and do not dispatch builder or worker.\n`);
  process.exit(0);
}

writeFileSync(plan.path, setStatus(readFileSync(plan.path, 'utf8'), 'approved', new Date().toISOString()));
process.stdout.write(`The user approved ${toPosix(relative(plansRoot, plan.path))}. Builder and worker may now be dispatched for this plan only. Any change of scope requires Status: amended and a new approval.\n`);
