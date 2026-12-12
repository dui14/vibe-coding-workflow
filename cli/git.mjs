import { execFileSync } from 'node:child_process';

function git(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function isGitRepo(root) {
  return git(root, ['rev-parse', '--is-inside-work-tree']) === 'true';
}

export function initRepo(root) {
  return git(root, ['init', '-q']) !== null && isGitRepo(root);
}

export function hooksPath(root) {
  return git(root, ['config', '--get', 'core.hooksPath']);
}

export function configureGitHooks(root, dir) {
  if (!isGitRepo(root)) return `Not a git repository. After "git init", run: git config core.hooksPath ${dir}`;
  const current = hooksPath(root);
  if (current === dir) return `Git hooks: ${dir} already active.`;
  if (current) return `Git hooks: core.hooksPath is "${current}"; left unchanged. Base-branch protection needs ${dir}/pre-commit to run.`;
  git(root, ['config', 'core.hooksPath', dir]);
  return `Git hooks: activated ${dir} (commits on the base branch are blocked).`;
}
