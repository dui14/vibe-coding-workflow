import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const CODE_SIGNALS = ['package.json', 'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle', 'composer.json', 'Gemfile', 'src', 'app'];
const PRODUCTION_SIGNALS = ['k8s', 'helm', 'terraform', 'docker-compose.prod.yml'];
const PIPELINE_SIGNALS = ['Dockerfile', '.github/workflows'];

export function commandExists(name) {
  const finder = process.platform === 'win32' ? 'where' : 'which';
  return spawnSync(finder, [name], { stdio: 'ignore' }).status === 0;
}

const anyExists = (dir, paths) => paths.some((path) => existsSync(join(dir, path)));

export function detectCase(dir) {
  if (!anyExists(dir, CODE_SIGNALS)) return '1';
  const production = anyExists(dir, PRODUCTION_SIGNALS) || PIPELINE_SIGNALS.every((path) => existsSync(join(dir, path)));
  return production ? '3' : '2';
}

export function detectAgents(adapters, dir) {
  return adapters.filter((adapter) => adapter.detect(dir)).map((adapter) => adapter.id);
}
