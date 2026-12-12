import { existsSync, readFileSync, readdirSync, rmSync, rmdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';

const toPosix = (path) => path.split('\\').join('/');
import { applyPlan, hash } from '../fsx.mjs';
import { readManifest, writeManifest } from '../manifest.mjs';
import { loadRegistry } from '../registry.mjs';
import { adapterById } from '../adapters/index.mjs';
import { out, printResults } from '../report.mjs';

function pruneEmptyDirs(root, relDir, prefixes) {
  let dir = toPosix(relDir);
  while (prefixes.some((prefix) => `${dir}/`.startsWith(prefix) && `${dir}/` !== prefix)) {
    const abs = join(root, dir);
    if (!existsSync(abs) || readdirSync(abs).length > 0) return;
    rmdirSync(abs);
    dir = toPosix(dirname(dir));
  }
}

function removeStale(root, adapter, planned, manifest, dryRun) {
  const results = [];
  for (const [path, recorded] of Object.entries(manifest.files)) {
    if (planned.has(path) || !adapter.generatedPrefixes.some((prefix) => path.startsWith(prefix))) continue;
    const abs = join(root, path);
    if (!existsSync(abs)) {
      delete manifest.files[path];
      continue;
    }
    if (hash(readFileSync(abs)) !== recorded) {
      results.push({ path, action: 'skipped', reason: 'source removed but file edited by hand' });
      continue;
    }
    if (!dryRun) {
      rmSync(abs);
      pruneEmptyDirs(root, dirname(path), adapter.generatedPrefixes);
    }
    delete manifest.files[path];
    results.push({ path, action: 'removed' });
  }
  return results;
}

export function syncAdapters(root, manifest, registry, { dryRun = false } = {}) {
  return manifest.agents.flatMap((id) => {
    const adapter = adapterById(id);
    const entries = adapter.plan(root, { manifest, registry });
    const results = applyPlan(root, entries, manifest, { dryRun });
    const planned = new Set(entries.map((entry) => entry.path));
    return [...results, ...removeStale(root, adapter, planned, manifest, dryRun)];
  });
}

export async function runSync(args) {
  const root = resolve(args.dir || process.cwd());
  const manifest = readManifest(root);
  if (!manifest) throw new Error('No .agents/manifest.json found. Run init first.');
  const results = syncAdapters(root, manifest, loadRegistry(), { dryRun: args.dryRun });
  writeManifest(root, manifest, { dryRun: args.dryRun });
  printResults(args.dryRun ? 'Adapters (dry run)' : 'Adapters', results);
  if (results.some((result) => result.action === 'skipped')) {
    out('Skipped files keep your edits. Move the change into .agents/ and delete the file to regenerate it.');
  }
  return 0;
}
