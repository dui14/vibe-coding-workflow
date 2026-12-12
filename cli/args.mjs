const LIST_FLAGS = ['agents', 'mcp', 'ui'];
const VALUE_FLAGS = ['case', 'dir', ...LIST_FLAGS];
const BOOLEAN_FLAGS = { yes: 'yes', y: 'yes', 'dry-run': 'dryRun', 'no-team': 'noTeam', help: 'help', h: 'help', version: 'version' };

export const HELP = `Usage: npx dui14/vibe-coding-workflow [command] [options]

Commands:
  init      Set up the workflow in a project (default)
  sync      Regenerate agent adapters from .agents/
  doctor    Check the setup and report problems

Options:
  --agents <list>   Agents to set up, comma separated (available: claude)
  --case <1|2|3>    1 build from nothing, 2 half-built source, 3 scale a finished product
  --mcp <list>      MCP servers, comma separated, or "none"
  --ui <list>       UI skills to install separately, comma separated, or "none"
  --dir <path>      Target project folder (default: current folder)
  --no-team         Let the main session write files (no orchestrator-only gate)
  --dry-run         Show what would be written without writing
  -y, --yes         Accept defaults for every question
  -h, --help        Show this help
  --version         Show the version
`;

function splitList(value) {
  if (value === undefined) return undefined;
  if (value === '' || value === 'none') return [];
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

export function parseArgs(argv) {
  const args = { command: 'init' };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('-')) {
      positional.push(token);
      continue;
    }
    const [rawKey, inline] = token.replace(/^-+/, '').split('=', 2);
    if (BOOLEAN_FLAGS[rawKey]) {
      args[BOOLEAN_FLAGS[rawKey]] = true;
    } else if (VALUE_FLAGS.includes(rawKey)) {
      const value = inline ?? argv[++i];
      if (value === undefined) throw new Error(`Missing value for --${rawKey}`);
      args[rawKey] = LIST_FLAGS.includes(rawKey) ? splitList(value) : value;
    } else {
      throw new Error(`Unknown option ${token}`);
    }
  }
  if (positional[0]) args.command = positional[0];
  return args;
}
