import { readFileSync, existsSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative, resolve, dirname, basename, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';

export const CLOSED_STATUSES = ['done', 'cancelled'];
export const PENDING_STATUSES = ['awaiting-approval', 'amended'];
export const WRITE_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];

export async function readInput() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

export function projectRoot(input = {}) {
  return resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
}

export function loadConfig(root) {
  const dir = join(root, '.agents');
  return {
    team: readJson(join(dir, 'team.json'), { orchestratorOnly: false, roles: {} }),
    gitCfg: readJson(join(dir, 'git.json'), { base: 'auto', protectBase: false, baseWritable: [] }),
    project: readJson(join(dir, 'project.json'), { mode: 'unset', verify: { commands: [] } })
  };
}

export function toPosix(path) {
  return path.split('\\').join('/');
}

export function globToRegExp(glob) {
  let pattern = '';
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (char === '*') {
      if (glob[i + 1] === '*') {
        const slash = glob[i + 2] === '/';
        pattern += slash ? '(?:.*/)?' : '.*';
        i += slash ? 2 : 1;
      } else {
        pattern += '[^/]*';
      }
    } else if (char === '?') {
      pattern += '[^/]';
    } else {
      pattern += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${pattern}$`);
}

export function matchesAny(path, globs = []) {
  return globs.some((glob) => globToRegExp(glob).test(path));
}

export function relativeInside(root, file) {
  const absolute = isAbsolute(file) ? file : resolve(root, file);
  const rel = relative(root, absolute);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null;
  return toPosix(rel);
}

export function workRootFor(file, root) {
  let dir = dirname(isAbsolute(file) ? file : resolve(root, file));
  while (true) {
    if (existsSync(join(dir, '.git'))) {
      return relativeInside(root, join(dir, '.probe')) === null ? root : dir;
    }
    const parent = dirname(dir);
    if (parent === dir) return root;
    dir = parent;
  }
}

export function git(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function hasCommits(cwd) {
  return git(cwd, ['rev-parse', '--verify', '--quiet', 'HEAD']) !== null;
}

export function currentBranch(cwd) {
  return git(cwd, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
}

export function baseBranch(cwd, gitCfg = {}) {
  if (gitCfg.base && gitCfg.base !== 'auto') return gitCfg.base;
  const remoteHead = git(cwd, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD']);
  if (remoteHead) return remoteHead.replace(/^origin\//, '');
  for (const name of ['main', 'master']) {
    if (git(cwd, ['show-ref', '--verify', '--quiet', `refs/heads/${name}`]) !== null) return name;
  }
  return git(cwd, ['config', '--get', 'init.defaultBranch']) || 'main';
}

export function gitState(cwd, gitCfg) {
  return { branch: currentBranch(cwd), base: baseBranch(cwd, gitCfg), hasCommits: hasCommits(cwd) };
}

export function mainRoot(root) {
  const common = git(root, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const own = git(root, ['rev-parse', '--path-format=absolute', '--git-dir']);
  if (!common || !own || resolve(common) === resolve(own) || basename(common) !== '.git') return root;
  const top = git(root, ['rev-parse', '--show-toplevel']);
  return top ? join(dirname(common), relative(top, root)) : root;
}

export function resolveRole(input, team) {
  if (input.agent_id) return input.agent_type || 'general-purpose';
  return team.orchestratorOnly ? 'orchestrator' : null;
}

export function readStatus(text = '') {
  const match = /^Status:\s*([A-Za-z-]+)/im.exec(text);
  return match ? match[1].toLowerCase() : null;
}

export function setStatus(text, status, stamp) {
  const line = `Status: ${status}`;
  let next = /^Status:.*$/im.test(text) ? text.replace(/^Status:.*$/im, line) : `${line}\n\n${text}`;
  if (stamp) {
    const stampLine = `Approved-at: ${stamp}`;
    next = /^Approved-at:.*$/im.test(next)
      ? next.replace(/^Approved-at:.*$/im, stampLine)
      : next.replace(/^Status:.*$/im, `${line}\n${stampLine}`);
  }
  return next;
}

export function listPlans(root, plansDir) {
  const dir = join(root, plansDir);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const path = join(dir, name);
      const text = readFileSync(path, 'utf8');
      return { slug: name.slice(0, -3), path, status: readStatus(text), mtime: statSync(path).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

export function activePlan(root, plansDir) {
  return listPlans(root, plansDir).find((plan) => !CLOSED_STATUSES.includes(plan.status)) || null;
}

export function pendingPlan(root, plansDir, slug) {
  const plans = listPlans(root, plansDir);
  if (slug) return plans.find((plan) => plan.slug === slug && PENDING_STATUSES.includes(plan.status)) || null;
  return plans.find((plan) => PENDING_STATUSES.includes(plan.status)) || null;
}

export function hasApprovedPlan(root, plansDir) {
  return activePlan(root, plansDir)?.status === 'approved';
}

export function applyEdit(current, toolName, toolInput = {}) {
  if (toolName === 'Write') return toolInput.content ?? '';
  const edits = toolName === 'MultiEdit' ? toolInput.edits || [] : toolName === 'Edit' ? [toolInput] : null;
  if (!edits) return null;
  let text = current;
  for (const edit of edits) {
    const from = edit.old_string ?? '';
    const to = edit.new_string ?? '';
    text = edit.replace_all ? text.split(from).join(to) : text.replace(from, () => to);
  }
  return text;
}

export function checkPlanEdit({ current, next }) {
  if (next === null) return null;
  const before = readStatus(current);
  const after = readStatus(next);
  if (after === 'approved' && before !== 'approved') {
    return 'Only the user approves a plan, by typing the approval keyword. Leave Status as awaiting-approval or amended.';
  }
  if (before === 'approved' && next !== current && !['amended', ...CLOSED_STATUSES].includes(after)) {
    return 'This plan is approved. To change it, set Status: amended so the user approves the new version.';
  }
  return null;
}

export function checkWrite({ rel, role, team, gitCfg, git: state, approved }) {
  if (rel === null) {
    return role ? 'Writes outside the project are not allowed for team agents.' : null;
  }
  if (role === 'orchestrator' && team.orchestratorOnly) {
    return 'The orchestrator does not write files. Dispatch planner, builder or worker with a brief.';
  }
  if (role) {
    const spec = team.roles?.[role];
    if (!spec) return `Agent "${role}" is not part of the team in .agents/team.json and has no write access.`;
    if (!matchesAny(rel, spec.writes) || matchesAny(rel, spec.deny)) {
      return `Role "${role}" may not write ${rel}. Allowed: ${(spec.writes || []).join(', ') || 'nothing'}; denied: ${(spec.deny || []).join(', ') || 'none'}.`;
    }
    if (spec.needsApproval && !approved) {
      return `Role "${role}" needs an approved plan in ${team.approval?.plansDir || 'spec/plans'}. Ask the user to review the plan and type the approval keyword.`;
    }
  }
  if (gitCfg.protectBase && state.hasCommits && state.branch && state.branch === state.base && !matchesAny(rel, gitCfg.baseWritable)) {
    return `Writes on the base branch "${state.base}" are blocked. Create or switch to a branch (${(gitCfg.prefixes || []).map((p) => `${p}/...`).join(', ')}) first.`;
  }
  return null;
}

export function checkDispatch({ subagentType, team, approved }) {
  const type = subagentType || 'general-purpose';
  const spec = team.roles?.[type];
  if (team.orchestratorOnly && !spec && !(team.externalAgents || []).includes(type)) {
    return `Agent "${type}" is not part of the team. Dispatch one of: ${Object.keys(team.roles || {}).filter((r) => r !== 'orchestrator').join(', ')}.`;
  }
  if (spec?.needsApproval && !approved) {
    return `Role "${type}" needs an approved plan. Present the plan in ${team.approval?.plansDir || 'spec/plans'} and wait for the user to type the approval keyword.`;
  }
  return null;
}

export function parseApproval(prompt = '', keyword = 'approve') {
  const tokens = prompt.trim().split(/\s+/);
  const first = (tokens[0] || '').toLowerCase().replace(/[.!,:;]+$/, '');
  if (first !== keyword.toLowerCase()) return null;
  const slug = tokens[1] ? tokens[1].replace(/[.!,:;]+$/, '').replace(/\.md$/, '') : null;
  return { slug };
}

export function readCache(root, name) {
  return readJson(join(root, '.agents', '.cache', `${name}.json`), {});
}

export function writeCache(root, name, value) {
  const dir = join(root, '.agents', '.cache');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.json`), JSON.stringify(value, null, 2));
}

export function deny(reason) {
  process.stderr.write(`${reason}\n`);
  process.exit(2);
}
