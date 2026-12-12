import { summarize, formatSummary } from './fsx.mjs';

export const out = (text = '') => process.stdout.write(`${text}\n`);

export function printResults(label, results) {
  const counts = summarize(results);
  const skipped = results.filter((result) => result.action === 'skipped');
  out(`${label}: ${formatSummary(counts)}`);
  for (const result of skipped) out(`  skipped ${result.path} (${result.reason})`);
  return counts;
}
