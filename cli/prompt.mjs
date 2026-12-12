import { createInterface } from 'node:readline/promises';

export function createPrompter({ interactive }) {
  const rl = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : null;

  async function choose(question, options, defaults, { multi = false } = {}) {
    if (!rl) return defaults;
    process.stdout.write(`\n${question}\n`);
    options.forEach((option, index) => {
      const mark = defaults.includes(option.value) ? '*' : ' ';
      const hint = option.hint ? `  (${option.hint})` : '';
      process.stdout.write(`  ${mark} ${index + 1}. ${option.label}${hint}\n`);
    });
    const help = multi ? 'numbers separated by commas, 0 for none' : 'one number';
    while (true) {
      const answer = (await rl.question(`Enter ${help}, or press Enter for the starred default: `)).trim();
      if (!answer) return defaults;
      if (multi && answer === '0') return [];
      const picks = answer.split(',').map((part) => Number(part.trim()) - 1);
      const valid = picks.every((index) => Number.isInteger(index) && options[index]);
      if (valid && (multi || picks.length === 1)) return picks.map((index) => options[index].value);
      process.stdout.write('Invalid choice, try again.\n');
    }
  }

  async function confirm(question, fallback = true) {
    if (!rl) return fallback;
    const answer = (await rl.question(`${question} ${fallback ? '[Y/n]' : '[y/N]'} `)).trim().toLowerCase();
    if (!answer) return fallback;
    return answer === 'y' || answer === 'yes';
  }

  function close() {
    rl?.close();
  }

  return { choose, confirm, close };
}
