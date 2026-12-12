import { emitKeypressEvents } from 'node:readline';
import { createInterface } from 'node:readline/promises';

export class PromptCancelled extends Error {
  constructor() {
    super('Cancelled.');
    this.name = 'PromptCancelled';
  }
}

const ESC = '\x1b[';
const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;

function paint(enabled) {
  const wrap = (code) => (text) => (enabled ? `${ESC}${code}m${text}${ESC}0m` : text);
  return { cyan: wrap('36'), green: wrap('32'), dim: wrap('2'), bold: wrap('1') };
}

export function initialState(options, defaults = [], multi = false) {
  const first = options.findIndex((option) => defaults.includes(option.value));
  return {
    multi,
    cursor: first < 0 ? 0 : first,
    selected: multi ? options.filter((option) => defaults.includes(option.value)).map((option) => option.value) : [],
    status: 'open'
  };
}

function toggle(selected, value) {
  return selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value];
}

export function reduce(state, options, key = {}) {
  const count = options.length;
  const name = key.name;
  if ((key.ctrl && name === 'c') || name === 'escape') return { ...state, status: 'cancelled' };
  if (name === 'return' || name === 'enter') return { ...state, status: 'done' };
  if (name === 'up' || name === 'k') return { ...state, cursor: (state.cursor - 1 + count) % count };
  if (name === 'down' || name === 'j' || name === 'tab') return { ...state, cursor: (state.cursor + 1) % count };
  if (name === 'home') return { ...state, cursor: 0 };
  if (name === 'end') return { ...state, cursor: count - 1 };
  if (/^[1-9]$/.test(key.sequence || '') && Number(key.sequence) <= count) {
    const index = Number(key.sequence) - 1;
    if (!state.multi) return { ...state, cursor: index };
    return { ...state, cursor: index, selected: toggle(state.selected, options[index].value) };
  }
  if (!state.multi) return state;
  if (name === 'space') return { ...state, selected: toggle(state.selected, options[state.cursor].value) };
  if (name === 'a') {
    const all = state.selected.length === count;
    return { ...state, selected: all ? [] : options.map((option) => option.value) };
  }
  return state;
}

export function result(state, options) {
  if (!state.multi) return [options[state.cursor].value];
  return options.filter((option) => state.selected.includes(option.value)).map((option) => option.value);
}

export function renderChoice(question, options, state, color = paint(false)) {
  const help = state.multi
    ? 'up/down move, space select, a all, enter confirm'
    : 'up/down move, enter select';
  const width = Math.max(...options.map((option) => option.label.length));
  const lines = [`${color.bold('?')} ${color.bold(question)} ${color.dim(`(${help})`)}`];
  options.forEach((option, index) => {
    const active = index === state.cursor;
    const pointer = active ? color.cyan('>') : ' ';
    const box = state.multi ? (state.selected.includes(option.value) ? color.green('[x]') : '[ ]') : '';
    const label = option.hint ? option.label.padEnd(width) : option.label;
    const hint = option.hint ? `  ${color.dim(option.hint)}` : '';
    const text = active ? color.cyan(label) : label;
    lines.push(`${pointer} ${box ? `${box} ` : ''}${text}${hint}`);
  });
  if (state.multi && state.selected.length === 0) lines.push(color.dim('  nothing selected'));
  return lines;
}

export function summaryLine(question, labels, color = paint(false)) {
  return `${color.green('>')} ${question}: ${color.cyan(labels.length ? labels.join(', ') : 'none')}`;
}

function rows(lines, columns) {
  return lines.reduce((total, line) => total + Math.max(1, Math.ceil(line.replace(ANSI, '').length / columns)), 0);
}

function keyPrompt(input, output, { render, onKey, summary }) {
  return new Promise((resolve, reject) => {
    let drawn = 0;
    const columns = () => output.columns || 80;
    const clear = () => {
      if (drawn) output.write(`${ESC}${drawn}A\r${ESC}0J`);
    };
    const draw = () => {
      clear();
      const lines = render();
      output.write(`${lines.join('\n')}\n`);
      drawn = rows(lines, columns());
    };
    const wasRaw = Boolean(input.isRaw);
    const finish = (error, value) => {
      input.off('keypress', handle);
      input.setRawMode(wasRaw);
      input.pause();
      clear();
      if (!error) output.write(`${summary(value)}\n`);
      output.write(`${ESC}?25h`);
      if (error) reject(error);
      else resolve(value);
    };
    const handle = (sequence, key) => {
      const outcome = onKey(key || { name: sequence, sequence });
      if (outcome === 'cancel') return finish(new PromptCancelled());
      if (outcome && outcome.done) return finish(null, outcome.value);
      draw();
    };
    emitKeypressEvents(input);
    input.setRawMode(true);
    input.on('keypress', handle);
    input.resume();
    output.write(`${ESC}?25l`);
    draw();
  });
}

export function parseNumbers(answer, count, multi) {
  const parts = answer.split(/[\s,]+/).filter(Boolean);
  const picks = parts.map((part) => Number(part) - 1);
  if (!picks.length || !picks.every((index) => Number.isInteger(index) && index >= 0 && index < count)) return null;
  if (!multi && picks.length !== 1) return null;
  return [...new Set(picks)];
}

export function createPrompter({ interactive, input = process.stdin, output = process.stdout, color } = {}) {
  const keys = interactive && input.isTTY && typeof input.setRawMode === 'function';
  const colors = paint(color ?? (Boolean(output.isTTY) && !process.env.NO_COLOR));
  let rl = null;
  const lineReader = () => {
    rl ??= createInterface({ input, output });
    return rl;
  };

  async function chooseByNumber(question, options, defaults, multi) {
    output.write(`\n${question}\n`);
    options.forEach((option, index) => {
      const mark = defaults.includes(option.value) ? '*' : ' ';
      const hint = option.hint ? `  (${option.hint})` : '';
      output.write(`  ${mark} ${index + 1}. ${option.label}${hint}\n`);
    });
    const help = multi ? 'the numbers you want, separated by spaces or commas (0 for none)' : 'one number';
    while (true) {
      const answer = (await lineReader().question(`Type ${help}, or press Enter to keep the starred ones: `)).trim();
      if (!answer) return defaults;
      if (multi && answer === '0') return [];
      const picks = parseNumbers(answer, options.length, multi);
      if (picks) return picks.map((index) => options[index].value);
      output.write('Invalid choice, try again.\n');
    }
  }

  async function choose(question, options, defaults, { multi = false } = {}) {
    if (!interactive) return defaults;
    if (!keys) return chooseByNumber(question, options, defaults, multi);
    let state = initialState(options, defaults, multi);
    return keyPrompt(input, output, {
      render: () => renderChoice(question, options, state, colors),
      onKey: (key) => {
        state = reduce(state, options, key);
        if (state.status === 'cancelled') return 'cancel';
        if (state.status === 'done') return { done: true, value: result(state, options) };
        return null;
      },
      summary: (value) => summaryLine(question, options.filter((option) => value.includes(option.value)).map((option) => option.label), colors)
    });
  }

  async function confirm(question, fallback = true) {
    if (!interactive) return fallback;
    const hint = fallback ? '(Y/n)' : '(y/N)';
    if (!keys) {
      const answer = (await lineReader().question(`${question} ${hint} `)).trim().toLowerCase();
      if (!answer) return fallback;
      return answer === 'y' || answer === 'yes';
    }
    return keyPrompt(input, output, {
      render: () => [`${colors.bold('?')} ${colors.bold(question)} ${colors.dim(hint)}`],
      onKey: (key = {}) => {
        if ((key.ctrl && key.name === 'c') || key.name === 'escape') return 'cancel';
        if (key.name === 'return' || key.name === 'enter') return { done: true, value: fallback };
        if (key.name === 'y') return { done: true, value: true };
        if (key.name === 'n') return { done: true, value: false };
        return null;
      },
      summary: (value) => summaryLine(question, [value ? 'Yes' : 'No'], colors)
    });
  }

  function close() {
    rl?.close();
  }

  return { choose, confirm, close };
}
