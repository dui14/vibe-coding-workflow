import { readInput, projectRoot, loadConfig, mainRoot, hasApprovedPlan, checkDispatch, deny } from './lib.mjs';

const input = await readInput();
const root = projectRoot(input);
const { team } = loadConfig(root);
const reason = checkDispatch({
  subagentType: input.tool_input?.subagent_type,
  team,
  approved: hasApprovedPlan(mainRoot(root), team.approval?.plansDir || 'spec/plans')
});
if (reason) deny(reason);
