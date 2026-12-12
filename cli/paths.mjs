import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const PKG_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TEMPLATE_CORE = join(PKG_ROOT, 'templates', 'core');
export const REGISTRY_DIR = join(PKG_ROOT, 'registry');
export const PKG_VERSION = JSON.parse(readFileSync(join(PKG_ROOT, 'package.json'), 'utf8')).version;
export const MANIFEST_PATH = '.agents/manifest.json';
export const MIN_NODE_MAJOR = 18;
