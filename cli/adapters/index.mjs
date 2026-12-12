import { claude } from './claude.mjs';

export const ADAPTERS = [claude];

export function adapterById(id) {
  const adapter = ADAPTERS.find((item) => item.id === id);
  if (!adapter) throw new Error(`Unknown agent "${id}". Available: ${ADAPTERS.map((item) => item.id).join(', ')}.`);
  return adapter;
}
