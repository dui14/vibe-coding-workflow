import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, chmodSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { hasTable } from './toml.mjs';

export const hash = (content) => createHash('sha256').update(content).digest('hex');
export const toBuffer = (content) => (Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8'));

export function walk(dir, prefix = '') {
  if (!existsSync(dir)) return [];
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...walk(join(dir, entry.name), rel));
    else if (entry.isFile()) files.push(rel);
  }
  return files.sort();
}

export function readJsonFile(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export function mergeJson(existing, incoming) {
  if (Array.isArray(existing) && Array.isArray(incoming)) {
    const seen = new Set(existing.map((item) => JSON.stringify(item)));
    return [...existing, ...incoming.filter((item) => !seen.has(JSON.stringify(item)))];
  }
  if (isObject(existing) && isObject(incoming)) {
    const merged = { ...existing };
    for (const key of Object.keys(incoming)) {
      merged[key] = key in existing ? mergeJson(existing[key], incoming[key]) : incoming[key];
    }
    return merged;
  }
  return existing === undefined ? incoming : existing;
}

function write(abs, content, mode, dryRun) {
  if (dryRun) return;
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
  if (mode) chmodSync(abs, mode);
}

const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;

function applyFile(root, entry, manifest, dryRun) {
  const abs = join(root, entry.path);
  const next = toBuffer(entry.content);
  const nextHash = hash(next);
  if (!existsSync(abs)) {
    write(abs, next, entry.mode, dryRun);
    manifest.files[entry.path] = nextHash;
    return { path: entry.path, action: 'created' };
  }
  const currentHash = hash(readFileSync(abs));
  if (currentHash === nextHash) {
    if (entry.strategy === 'generated') manifest.files[entry.path] = nextHash;
    return { path: entry.path, action: 'unchanged' };
  }
  if (entry.strategy === 'generated' && manifest.files[entry.path] === currentHash) {
    write(abs, next, entry.mode, dryRun);
    manifest.files[entry.path] = nextHash;
    return { path: entry.path, action: 'updated' };
  }
  const reason = entry.strategy === 'generated' && manifest.files[entry.path] ? 'edited by hand' : 'already exists';
  return { path: entry.path, action: 'skipped', reason };
}

function applyJsonMerge(root, entry, dryRun) {
  const abs = join(root, entry.path);
  if (!existsSync(abs)) {
    write(abs, jsonText(entry.content), undefined, dryRun);
    return { path: entry.path, action: 'created' };
  }
  let existing;
  try {
    existing = JSON.parse(readFileSync(abs, 'utf8'));
  } catch {
    return { path: entry.path, action: 'skipped', reason: 'invalid JSON, fix it and run again' };
  }
  const merged = mergeJson(existing, entry.content);
  if (JSON.stringify(merged) === JSON.stringify(existing)) return { path: entry.path, action: 'unchanged' };
  write(abs, jsonText(merged), undefined, dryRun);
  return { path: entry.path, action: 'merged' };
}

function applyAppendLines(root, entry, dryRun) {
  const abs = join(root, entry.path);
  const current = existsSync(abs) ? readFileSync(abs, 'utf8') : '';
  const present = new Set(current.split(/\r?\n/).map((line) => line.trim()));
  const missing = entry.content.filter((line) => !present.has(line.trim()));
  if (missing.length === 0) return { path: entry.path, action: 'unchanged' };
  const separator = current && !current.endsWith('\n') ? '\n' : '';
  write(abs, `${current}${separator}${missing.join('\n')}\n`, undefined, dryRun);
  return { path: entry.path, action: current ? 'merged' : 'created' };
}

function applyTomlTables(root, entry, dryRun) {
  const abs = join(root, entry.path);
  const current = existsSync(abs) ? readFileSync(abs, 'utf8') : '';
  const missing = entry.content.filter((table) => !hasTable(current, table.header));
  if (missing.length === 0) return { path: entry.path, action: 'unchanged' };
  const separator = current ? (current.endsWith('\n') ? '\n' : '\n\n') : '';
  write(abs, `${current}${separator}${missing.map((table) => table.text).join('\n')}`, undefined, dryRun);
  return { path: entry.path, action: current ? 'merged' : 'created' };
}

export function applyPlan(root, entries, manifest, { dryRun = false } = {}) {
  manifest.files ??= {};
  return entries.map((entry) => {
    if (entry.strategy === 'json-merge') return applyJsonMerge(root, entry, dryRun);
    if (entry.strategy === 'toml-tables') return applyTomlTables(root, entry, dryRun);
    if (entry.strategy === 'append-lines') return applyAppendLines(root, entry, dryRun);
    return applyFile(root, entry, manifest, dryRun);
  });
}

export function summarize(results) {
  const counts = { created: 0, updated: 0, merged: 0, removed: 0, unchanged: 0, skipped: 0 };
  for (const result of results) counts[result.action] += 1;
  return counts;
}

export function formatSummary(counts) {
  return Object.entries(counts).map(([action, count]) => `${action} ${count}`).join(', ');
}

export function changeCount(counts) {
  return counts.created + counts.updated + counts.merged + counts.removed;
}
