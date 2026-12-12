import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TEMPLATE_CORE } from './paths.mjs';
import { walk } from './fsx.mjs';

const SKILL_PATH = /^\.agents\/skills\/([^/]+)\//;
const BLUEPRINT_PATH = /^\.agents\/blueprints\/([^/]+)\.md$/;
const EXECUTABLE_PREFIX = '.githooks/';
const EXECUTABLE_MODE = 0o755;

const UI_SKILL_DIRS = [['.agents', 'skills'], ['.claude', 'skills']];

export function selectedSkills(cases, caseId) {
  return [...new Set([...cases.baseSkills, ...cases.cases[caseId].skills])];
}

export function missingUiSkills(root, cases, ui = []) {
  return ui
    .filter((name) => !UI_SKILL_DIRS.some((dir) => existsSync(join(root, ...dir, name, 'SKILL.md'))))
    .map((name) => ({ name, install: cases.uiSkills[name]?.install }));
}

export function buildCorePlan({ cases, caseId, overrides = {} }) {
  const selected = cases.cases[caseId];
  if (!selected) throw new Error(`Unknown case "${caseId}". Use 1, 2 or 3.`);
  const skills = new Set(selectedSkills(cases, caseId));
  const blueprints = new Set(selected.blueprints);
  const optionalFiles = new Set(Object.values(cases.cases).flatMap((item) => item.files));
  const entries = [];
  for (const rel of walk(TEMPLATE_CORE)) {
    const skill = SKILL_PATH.exec(rel);
    if (skill && !skills.has(skill[1])) continue;
    const blueprint = BLUEPRINT_PATH.exec(rel);
    if (blueprint && !blueprints.has(blueprint[1])) continue;
    if (optionalFiles.has(rel) && !selected.files.includes(rel)) continue;
    entries.push({
      path: rel,
      content: overrides[rel] ?? readFileSync(join(TEMPLATE_CORE, rel)),
      strategy: 'create',
      mode: rel.startsWith(EXECUTABLE_PREFIX) ? EXECUTABLE_MODE : undefined
    });
  }
  entries.push({ path: '.gitignore', content: cases.gitignore, strategy: 'append-lines' });
  return entries;
}
