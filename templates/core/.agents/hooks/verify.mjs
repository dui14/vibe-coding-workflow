import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readInput, projectRoot, loadConfig, git, readCache, writeCache } from './lib.mjs';

const OUTPUT_TAIL_LINES = 30;
const COMMAND_TIMEOUT_MS = 10 * 60 * 1000;

const input = await readInput();
const root = projectRoot(input);
const { team, project } = loadConfig(root);
const commands = project.verify?.commands || [];
if (commands.length === 0) process.exit(0);

const status = git(root, ['status', '--porcelain']);
if (status === '') process.exit(0);

const diff = git(root, ['diff', 'HEAD']) ?? '';
const hash = createHash('sha256').update(`${status}\n${diff}`).digest('hex');
const cache = readCache(root, 'verify');
if (cache.hash === hash) process.exit(0);

const failures = [];
for (const command of commands) {
  const result = spawnSync(command, { cwd: root, shell: true, encoding: 'utf8', timeout: COMMAND_TIMEOUT_MS });
  if (result.status !== 0) {
    const output = `${result.stdout || ''}${result.stderr || ''}`.trim().split('\n').slice(-OUTPUT_TAIL_LINES).join('\n');
    failures.push(`$ ${command} (exit ${result.status ?? 'timeout'})\n${output}`);
  }
}

const streak = failures.length === 0 ? 0 : input.stop_hook_active ? (cache.streak || 0) + 1 : 1;
writeCache(root, 'verify', { hash, passed: failures.length === 0, streak });
if (failures.length === 0) process.exit(0);

if (streak > (team.maxAttempts || 3)) {
  process.stdout.write(JSON.stringify({ systemMessage: `Verification still fails after ${team.maxAttempts || 3} attempts. Stopping so the user can decide.` }));
  process.exit(0);
}

process.stderr.write(`Verification failed. Fix the cause through the builder, or report to the user if it is outside the approved plan.\n\n${failures.join('\n\n')}\n`);
process.exit(2);
