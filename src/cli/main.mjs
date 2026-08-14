import { readFile } from "node:fs/promises";

import { runDoctorCommand } from "./doctor-command.mjs";
import { runExecutionCommand } from "./execution-command.mjs";
import { runInitCommand } from "./init-command.mjs";
import { runTakeoverCommand } from "./takeover-command.mjs";
import { runWorkItemCommand } from "./work-item-command.mjs";
import { runReviewCommand } from "./review-command.mjs";

const HELP = `Agent Project Control

Usage:
  agent-control <command> [options]

Commands:
  init [--control-dir <path>] [--dry-run]
  doctor [--control-dir <path>] [--json]
  takeover [--control-dir <path>] [--json]
  review [--control-dir <path>] [--json]
  work-item <create|validate|show|list|ready|set-status|begin|finish|archive|history> [...]
  execution <register|start|test|collect|inspect|decide|close|retry|archive> [...]

Execution tests:
  agent-control execution test <execution-id> -- <registered command tokens>
  agent-control execution collect <execution-id> [--summary <text>] [--claimed-changed-file <path> ...]
    [--risk <text> ...] [--unresolved-issue <text> ...] [--rollback <text>]
  agent-control execution archive [--dry-run|--apply] [--keep <count>]

Work Item status:
  agent-control work-item set-status <work-item-id>
    [--delivery-status <status>] [--assurance-level <level>]
  agent-control work-item begin <work-item-id>
  agent-control work-item finish <work-item-id>
  agent-control work-item archive [--dry-run|--apply] [--id <work-item-id> ...]
  agent-control work-item history [<work-item-id>]

Options:
  -h, --help       Show this help message
  -v, --version    Show the installed version
`;
const COMMANDS = new Set(["init", "doctor", "takeover", "review", "work-item", "execution"]);

async function packageVersion() {
  const packageUrl = new URL("../../package.json", import.meta.url);
  const packageJson = JSON.parse(await readFile(packageUrl, "utf8"));
  return packageJson.version;
}

export async function runCli(args, io = console) {
  if (
    args.length === 0
    || args[0] === "--help"
    || args[0] === "-h"
    || (COMMANDS.has(args[0]) && (args[1] === "--help" || args[1] === "-h"))
  ) {
    io.log(HELP.trimEnd());
    return 0;
  }
  if (args[0] === "--version" || args[0] === "-v") {
    if (args.length !== 1) {
      io.error("--version does not accept additional arguments");
      return 1;
    }
    io.log(await packageVersion());
    return 0;
  }
  const [command, ...commandArgs] = args;
  try {
    switch (command) {
      case "init": return await runInitCommand(commandArgs, { cwd: process.cwd(), io });
      case "doctor": return await runDoctorCommand(commandArgs, { cwd: process.cwd(), io });
      case "takeover": return await runTakeoverCommand(commandArgs, { cwd: process.cwd(), io });
      case "review": return await runReviewCommand(commandArgs, { cwd: process.cwd(), io });
      case "work-item":
        await runWorkItemCommand(commandArgs, { repositoryRoot: process.cwd(), io });
        return 0;
      case "execution":
        await runExecutionCommand(commandArgs, { repositoryRoot: process.cwd(), io });
        return 0;
      default:
        io.error(command.startsWith("-") ? `Unknown option: ${command}` : `Unknown command: ${command}`);
        io.error("Run 'agent-control --help' for usage.");
        return 1;
    }
  } catch (error) {
    io.error(`${command} failed: ${error.message}`);
    return 1;
  }
}

export { HELP };
