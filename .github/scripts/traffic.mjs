import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function mergeTraffic(previous, clones) {
  const base = previous.base ?? (previous.days ? 0 : previous.count ?? 0);
  const days = { ...(previous.days || {}) };
  for (const day of clones.clones || []) {
    days[day.timestamp.slice(0, 10)] = { count: day.count, uniques: day.uniques };
  }
  const sorted = Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b)));
  const total = (key) => Object.values(sorted).reduce((sum, day) => sum + day[key], 0);
  return { count: base + total('count'), uniques: total('uniques'), base, days: sorted };
}

async function main() {
  const [repo, file, historyFile] = process.argv.slice(2);
  const token = process.env.GH_TOKEN;
  if (!repo || !file || !historyFile || !token) {
    throw new Error('usage: GH_TOKEN=... node traffic.mjs <owner/repo> <file> <history-file>');
  }
  const response = await fetch(`https://api.github.com/repos/${repo}/traffic/clones`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
  const previous = existsSync(historyFile)
    ? JSON.parse(readFileSync(historyFile, 'utf8'))
    : existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const next = mergeTraffic(previous, await response.json());
  writeFileSync(historyFile, `${JSON.stringify(next, null, 2)}\n`);
  writeFileSync(file, `${JSON.stringify({ count: next.count, uniques: next.uniques, base: next.base }, null, 2)}\n`);
  console.log(`clones: ${next.count}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
