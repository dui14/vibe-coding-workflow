import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { MANIFEST_PATH, PKG_VERSION } from './paths.mjs';
import { readJsonFile } from './fsx.mjs';

export function readManifest(root) {
  const path = join(root, MANIFEST_PATH);
  if (!existsSync(path)) return null;
  const manifest = readJsonFile(path, null);
  if (!manifest) throw new Error(`${MANIFEST_PATH} is not valid JSON.`);
  manifest.files ??= {};
  return manifest;
}

export function newManifest({ agents, caseId, mcp, ui }) {
  return { version: PKG_VERSION, agents, case: caseId, mcp, ui, files: {} };
}

export function writeManifest(root, manifest, { dryRun = false } = {}) {
  if (dryRun) return;
  const path = join(root, MANIFEST_PATH);
  mkdirSync(dirname(path), { recursive: true });
  const sorted = Object.fromEntries(Object.entries(manifest.files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(path, `${JSON.stringify({ ...manifest, version: PKG_VERSION, files: sorted }, null, 2)}\n`);
}
