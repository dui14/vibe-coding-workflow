const BARE_KEY = /^[A-Za-z0-9_-]+$/;

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export function tomlKey(key) {
  return BARE_KEY.test(key) ? key : JSON.stringify(key);
}

export function tomlValue(value) {
  if (typeof value === 'string') {
    if (value.includes('\n') && !value.includes("'''")) return `'''\n${value}'''`;
    return JSON.stringify(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `[${value.map(tomlValue).join(', ')}]`;
  if (isPlainObject(value)) {
    const entries = Object.entries(value).filter(([, item]) => item !== undefined && item !== null);
    return entries.length ? `{ ${entries.map(([key, item]) => `${tomlKey(key)} = ${tomlValue(item)}`).join(', ')} }` : '{}';
  }
  throw new Error(`Cannot write ${typeof value} as TOML`);
}

export function renderToml(object, path = []) {
  const lines = [];
  const tables = [];
  for (const [key, value] of Object.entries(object)) {
    if (value === undefined || value === null) continue;
    if (isPlainObject(value) && Object.values(value).some((item) => item !== undefined)) tables.push([key, value]);
    else lines.push(`${tomlKey(key)} = ${tomlValue(value)}`);
  }
  const blocks = lines.length ? [lines.join('\n')] : [];
  for (const [key, value] of tables) {
    const tablePath = [...path, key];
    const body = renderToml(value, tablePath);
    const hasScalars = Object.values(value).some((item) => !isPlainObject(item) && item !== undefined && item !== null);
    blocks.push(hasScalars ? `[${tablePath.map(tomlKey).join('.')}]\n${body}` : body);
  }
  return blocks.filter(Boolean).join('\n\n');
}

export function tomlTable(header, values) {
  const nested = header.split('.').reduceRight((inner, part) => ({ [part]: inner }), values);
  return { header, text: `${renderToml(nested).trim()}\n` };
}

export function hasTable(text, header) {
  const escaped = header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^\\s*\\[${escaped}\\]\\s*$`, 'm').test(text);
}
