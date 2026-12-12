import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { initialState, reduce, result, renderChoice, parseNumbers, createPrompter, PromptCancelled } from '../cli/prompt.mjs';

const MCP = [
  { value: 'context7', label: 'context7', hint: 'docs' },
  { value: 'github', label: 'github' },
  { value: 'playwright', label: 'playwright' },
  { value: 'codegraph', label: 'codegraph' }
];
const CASES = [
  { value: '1', label: 'Case 1' },
  { value: '2', label: 'Case 2' },
  { value: '3', label: 'Case 3' }
];

function press(state, options, ...names) {
  return names.reduce((current, name) => reduce(current, options, typeof name === 'string' ? { name, sequence: name } : name), state);
}

test('multi select adds to the defaults instead of replacing them', () => {
  const start = initialState(MCP, ['context7', 'github', 'playwright'], true);
  const state = press(start, MCP, 'down', 'down', 'down', 'space', 'return');
  assert.equal(state.status, 'done');
  assert.deepEqual(result(state, MCP), ['context7', 'github', 'playwright', 'codegraph']);
});

test('multi select toggles with space, digits and a', () => {
  const start = initialState(MCP, ['context7'], true);
  assert.deepEqual(result(press(start, MCP, 'space'), MCP), []);
  assert.deepEqual(result(press(start, MCP, '4'), MCP), ['context7', 'codegraph']);
  assert.deepEqual(result(press(start, MCP, 'a'), MCP), ['context7', 'github', 'playwright', 'codegraph']);
  assert.deepEqual(result(press(start, MCP, 'a', 'a'), MCP), []);
});

test('single select moves the cursor and returns one value', () => {
  const start = initialState(CASES, ['2']);
  assert.equal(start.cursor, 1);
  assert.deepEqual(result(press(start, CASES, 'up', 'up'), CASES), ['3']);
  assert.deepEqual(result(press(start, CASES, '1'), CASES), ['1']);
  assert.deepEqual(result(press(start, CASES, 'space', 'a'), CASES), ['2']);
  assert.equal(press(start, CASES, { name: 'c', ctrl: true }).status, 'cancelled');
});

test('render shows the cursor, checkboxes and an empty selection', () => {
  const state = initialState(MCP, ['github'], true);
  const lines = renderChoice('MCP servers', MCP, press(state, MCP, 'space'));
  assert.match(lines[0], /MCP servers \(up\/down move, space select, a all, enter confirm\)/);
  assert.equal(lines[2], '> [ ] github');
  assert.equal(lines.at(-1), '  nothing selected');
  assert.equal(renderChoice('Case', CASES, initialState(CASES, ['1']))[1], '> Case 1');
});

test('typed numbers accept spaces and commas', () => {
  assert.deepEqual(parseNumbers('1 2 3 4', 4, true), [0, 1, 2, 3]);
  assert.deepEqual(parseNumbers('1, 3,3', 4, true), [0, 2]);
  assert.equal(parseNumbers('5', 4, true), null);
  assert.equal(parseNumbers('1 2', 3, false), null);
  assert.equal(parseNumbers('x', 3, false), null);
});

function fakeTerminal() {
  const input = new PassThrough();
  Object.assign(input, { isTTY: true, isRaw: false, setRawMode(value) { this.isRaw = value; } });
  const output = new PassThrough();
  let text = '';
  output.on('data', (chunk) => { text += chunk; });
  output.columns = 80;
  return { input, output, text: () => text };
}

test('arrow keys and space drive the prompt in a terminal', async () => {
  const term = fakeTerminal();
  const prompter = createPrompter({ interactive: true, input: term.input, output: term.output, color: false });
  const answer = prompter.choose('MCP servers', MCP, ['context7'], { multi: true });
  term.input.write('\x1b[B');
  term.input.write(' ');
  term.input.write('\r');
  assert.deepEqual(await answer, ['context7', 'github']);
  assert.match(term.text(), /> MCP servers: context7, github/);
  assert.equal(term.input.isRaw, false);

  const yes = prompter.confirm('Write files now?', true);
  term.input.write('n');
  assert.equal(await yes, false);

  const cancelled = prompter.choose('Case', CASES, ['1']);
  term.input.write('\x03');
  await assert.rejects(cancelled, PromptCancelled);
  prompter.close();
});

test('without a terminal the defaults are used', async () => {
  const prompter = createPrompter({ interactive: false });
  assert.deepEqual(await prompter.choose('MCP', MCP, ['github'], { multi: true }), ['github']);
  assert.equal(await prompter.confirm('Write?', true), true);
});
