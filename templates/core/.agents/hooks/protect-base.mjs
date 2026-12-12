import { git, loadConfig, gitState } from './lib.mjs';

const root = git(process.cwd(), ['rev-parse', '--show-toplevel']) || process.cwd();
const { gitCfg } = loadConfig(root);
if (!gitCfg.protectBase) process.exit(0);

const state = gitState(root, gitCfg);
if (!state.hasCommits || state.branch !== state.base) process.exit(0);

process.stderr.write(`Commits on the base branch "${state.base}" are blocked by .agents/git.json (protectBase). Create a branch first, for example: git switch -c feat/<name>\n`);
process.exit(1);
