#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const NODE_KINDS = ['entry', 'module', 'store', 'external', 'job', 'queue', 'ui'];
export const EDGE_KINDS = ['call', 'read', 'write', 'publish', 'subscribe', 'http', 'render', 'schedule'];
export const EDGE_STATUSES = ['static-only', 'verified', 'runtime-only'];
export const RISKS = ['low', 'high'];
const EVIDENCE = /^(.+):(\d+)$/;
const DEFAULT_MODEL = 'docs/system/model.json';
const DEFAULT_OUT = 'docs/system/diagrams.md';

function lineCount(root, file, cache) {
  if (!cache.has(file)) {
    const abs = join(root, file);
    cache.set(file, existsSync(abs) ? readFileSync(abs, 'utf8').split('\n').length : null);
  }
  return cache.get(file);
}

function checkEvidence(where, evidence, root, cache, errors) {
  const match = EVIDENCE.exec(evidence || '');
  if (!match) return errors.push(`${where}: evidence "${evidence ?? ''}" must be path:line`);
  const lines = lineCount(root, match[1], cache);
  if (lines === null) return errors.push(`${where}: evidence file ${match[1]} does not exist`);
  const line = Number(match[2]);
  if (line < 1 || line > lines) errors.push(`${where}: evidence line ${line} is outside ${match[1]} (1-${lines})`);
}

function uniqueIds(items, label, errors) {
  const seen = new Set();
  for (const item of items) {
    if (!item.id) errors.push(`${label} without id`);
    else if (seen.has(item.id)) errors.push(`${label} id "${item.id}" is duplicated`);
    seen.add(item.id);
  }
  return seen;
}

export function validateModel(model, root) {
  const errors = [];
  const cache = new Map();
  if (!model || model.version !== 1) errors.push('version must be 1');
  const nodes = Array.isArray(model?.nodes) ? model.nodes : [];
  const edges = Array.isArray(model?.edges) ? model.edges : [];
  const flows = Array.isArray(model?.flows) ? model.flows : [];
  if (!nodes.length) errors.push('nodes must be a non-empty array');

  const nodeIds = uniqueIds(nodes, 'node', errors);
  for (const node of nodes) {
    const where = `node ${node.id}`;
    if (!NODE_KINDS.includes(node.kind)) errors.push(`${where}: kind must be one of ${NODE_KINDS.join(', ')}`);
    if (node.kind !== 'external' || node.evidence) checkEvidence(where, node.evidence, root, cache, errors);
  }

  const edgeIds = uniqueIds(edges, 'edge', errors);
  const edgeById = new Map(edges.map((edge) => [edge.id, edge]));
  for (const edge of edges) {
    const where = `edge ${edge.id}`;
    for (const end of ['from', 'to']) {
      if (!nodeIds.has(edge[end])) errors.push(`${where}: ${end} "${edge[end]}" is not a node`);
    }
    if (!EDGE_KINDS.includes(edge.kind)) errors.push(`${where}: kind must be one of ${EDGE_KINDS.join(', ')}`);
    if (!EDGE_STATUSES.includes(edge.status)) errors.push(`${where}: status must be one of ${EDGE_STATUSES.join(', ')}`);
    if (edge.status !== 'static-only' && !edge.trace) errors.push(`${where}: status ${edge.status} needs a trace (the command that observed it)`);
    if (edge.status !== 'runtime-only' || edge.evidence) checkEvidence(where, edge.evidence, root, cache, errors);
  }

  uniqueIds(flows, 'flow', errors);
  for (const flow of flows) {
    const where = `flow ${flow.id}`;
    if (!nodeIds.has(flow.entry)) errors.push(`${where}: entry "${flow.entry}" is not a node`);
    if (flow.risk !== undefined && !RISKS.includes(flow.risk)) errors.push(`${where}: risk must be low or high`);
    if (!Array.isArray(flow.steps) || !flow.steps.length) {
      errors.push(`${where}: steps must list edge ids`);
      continue;
    }
    const reached = new Set([flow.entry]);
    for (const step of flow.steps) {
      const edge = edgeById.get(step);
      if (!edgeIds.has(step) || !edge) {
        errors.push(`${where}: step "${step}" is not an edge`);
        continue;
      }
      if (!reached.has(edge.from)) errors.push(`${where}: step "${step}" starts at "${edge.from}", which the flow has not reached`);
      reached.add(edge.to);
    }
  }
  return errors;
}

export function evidenceFiles(model) {
  const files = new Set();
  for (const item of [...(model.nodes || []), ...(model.edges || [])]) {
    const match = EVIDENCE.exec(item.evidence || '');
    if (match) files.add(match[1]);
  }
  return [...files];
}

export function driftWarnings(model, root) {
  if (!model.commit) return ['commit is not recorded; drift cannot be checked'];
  let changed;
  try {
    execFileSync('git', ['cat-file', '-e', `${model.commit}^{commit}`], { cwd: root, stdio: 'ignore' });
    changed = execFileSync('git', ['diff', '--name-only', model.commit, '--'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    return [`commit ${model.commit} is not in this repository; drift cannot be checked`];
  }
  const changedSet = new Set(changed);
  return evidenceFiles(model).filter((file) => changedSet.has(file)).map((file) => `${file} changed since ${model.commit}; re-check the nodes and edges that cite it`);
}

function label(text) {
  return String(text).replace(/"/g, '#quot;');
}

function nodeShape(node, id) {
  const text = label(node.label || node.id);
  if (node.kind === 'store') return `${id}[("${text}")]`;
  if (node.kind === 'entry' || node.kind === 'ui') return `${id}(["${text}"])`;
  if (node.kind === 'external') return `${id}{{"${text}"}}`;
  if (node.kind === 'queue' || node.kind === 'job') return `${id}[/"${text}"/]`;
  return `${id}["${text}"]`;
}

const ARROWS = { verified: '-->', 'static-only': '-.->', 'runtime-only': '==>' };

export function renderModel(model, modelPath = DEFAULT_MODEL) {
  const ids = new Map(model.nodes.map((node, index) => [node.id, `n${index}`]));
  const nodeById = new Map(model.nodes.map((node) => [node.id, node]));
  const edgeById = new Map(model.edges.map((edge) => [edge.id, edge]));
  const out = [
    '# System diagrams',
    '',
    `Generated from \`${modelPath}\` at commit \`${model.commit || 'unknown'}\`. Do not edit by hand: update the model and render again.`,
    '',
    'Edges: solid = verified at runtime, dotted = static only, thick = runtime only.',
    '',
    '## Overview',
    '',
    '```mermaid',
    'flowchart LR'
  ];
  for (const node of model.nodes) out.push(`  ${nodeShape(node, ids.get(node.id))}`);
  for (const edge of model.edges) out.push(`  ${ids.get(edge.from)} ${ARROWS[edge.status] || '-->'}|${edge.kind}| ${ids.get(edge.to)}`);
  out.push('```');
  for (const flow of model.flows || []) {
    const steps = flow.steps.map((step) => edgeById.get(step)).filter(Boolean);
    const participants = [...new Set([flow.entry, ...steps.flatMap((edge) => [edge.from, edge.to])])];
    out.push('', `## Flow: ${flow.name || flow.id} (risk: ${flow.risk || 'low'})`, '', '```mermaid', 'sequenceDiagram');
    for (const id of participants) out.push(`  participant ${ids.get(id)} as ${label(nodeById.get(id)?.label || id)}`);
    for (const edge of steps) {
      const note = edge.status === 'static-only' ? ' (static only)' : '';
      out.push(`  ${ids.get(edge.from)}->>${ids.get(edge.to)}: ${label(edge.label || edge.kind)}${note}`);
    }
    out.push('```');
  }
  return `${out.join('\n')}\n`;
}

function option(args, name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

function loadModel(root, modelPath) {
  const abs = resolve(root, modelPath);
  if (!existsSync(abs)) throw new Error(`${modelPath} not found. Write the model first (see references/model-schema.md).`);
  return JSON.parse(readFileSync(abs, 'utf8'));
}

export function main(argv = process.argv.slice(2), root = process.cwd(), log = console.log) {
  const [command] = argv;
  const modelPath = option(argv, '--model', DEFAULT_MODEL);
  if (command !== 'check' && command !== 'render') {
    log('Usage: node system-model.mjs check|render [--model docs/system/model.json] [--out docs/system/diagrams.md] [--strict]');
    return 2;
  }
  let model;
  try {
    model = loadModel(root, modelPath);
  } catch (error) {
    log(`error ${error.message}`);
    return 1;
  }
  const errors = validateModel(model, root);
  if (command === 'render') {
    if (errors.length) {
      for (const message of errors) log(`error ${message}`);
      log('Fix the model before rendering.');
      return 1;
    }
    const outPath = option(argv, '--out', DEFAULT_OUT);
    const abs = resolve(root, outPath);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, renderModel(model, modelPath));
    log(`wrote ${outPath}`);
    return 0;
  }
  const warnings = driftWarnings(model, root);
  for (const message of errors) log(`error ${message}`);
  for (const message of warnings) log(`warn  ${message}`);
  log(`${errors.length} errors, ${warnings.length} warnings`);
  if (errors.length) return 1;
  return argv.includes('--strict') && warnings.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main();
}
