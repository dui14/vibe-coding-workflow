import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CLI = join(ROOT, 'bin', 'cli.mjs');

export function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'vcw-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function gitRepo(t, { commit = true } = {}) {
  const dir = tempDir(t);
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'test');
  if (commit) git(dir, 'commit', '-q', '--allow-empty', '-m', 'init');
  return dir;
}

export function cli(args, options = {}) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', ...options });
}

export function runHook(dir, script, input, env = {}, args = []) {
  return spawnSync(process.execPath, [join(dir, '.agents', 'hooks', script), ...args], {
    cwd: dir,
    input: JSON.stringify({ cwd: dir, ...input }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir, ...env }
  });
}

export function summaryLine(output, label) {
  const line = output.split('\n').find((item) => item.startsWith(`${label}:`)) || '';
  return Object.fromEntries([...line.matchAll(/(\w+) (\d+)/g)].map(([, key, value]) => [key, Number(value)]));
}
