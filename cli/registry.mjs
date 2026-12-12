import { join } from 'node:path';
import { REGISTRY_DIR } from './paths.mjs';
import { readJsonFile } from './fsx.mjs';

export function loadRegistry() {
  const mcp = readJsonFile(join(REGISTRY_DIR, 'mcp.json'), null);
  const cases = readJsonFile(join(REGISTRY_DIR, 'cases.json'), null);
  if (!mcp || !cases) throw new Error('Registry files are missing or invalid.');
  return { mcp, cases };
}
