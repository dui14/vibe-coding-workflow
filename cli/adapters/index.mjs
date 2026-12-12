import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const REQUIRED = ['id', 'label', 'detect', 'plan', 'generatedPrefixes'];

const files = readdirSync(DIR).filter((name) => name.endsWith('.mjs') && name !== 'index.mjs' && !name.startsWith('_'));
const modules = await Promise.all(files.map((name) => import(pathToFileURL(join(DIR, name)).href)));

export const ADAPTERS = modules
  .map((module) => module.default)
  .filter((adapter) => adapter && REQUIRED.every((key) => key in adapter))
  .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.id.localeCompare(b.id));

export function adapterById(id) {
  const adapter = ADAPTERS.find((item) => item.id === id);
  if (!adapter) throw new Error(`Unknown agent "${id}". Available: ${ADAPTERS.map((item) => item.id).join(', ')}.`);
  return adapter;
}
