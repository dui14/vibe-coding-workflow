#!/usr/bin/env node
import { parseArgs, HELP } from '../cli/args.mjs';
import { runInit } from '../cli/commands/init.mjs';
import { runSync } from '../cli/commands/sync.mjs';
import { runDoctor } from '../cli/commands/doctor.mjs';
import { PKG_VERSION } from '../cli/paths.mjs';

const COMMANDS = { init: runInit, sync: runSync, doctor: runDoctor };

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  process.stdout.write(HELP);
  process.exit(0);
}
if (args.version) {
  process.stdout.write(`${PKG_VERSION}\n`);
  process.exit(0);
}

const command = COMMANDS[args.command];
if (!command) {
  process.stderr.write(`Unknown command "${args.command}".\n\n${HELP}`);
  process.exit(1);
}

try {
  process.exitCode = await command(args);
} catch (error) {
  process.stderr.write(`Error: ${error.message}\n`);
  process.exitCode = 1;
}
