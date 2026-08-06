import { parseArgs } from "node:util";
import { readFile } from "node:fs/promises";

const HELP = `Agent Project Control

Usage:
  agent-control [options]

Options:
  -h, --help       Show this help message
  -v, --version    Show the installed version
`;

async function packageVersion() {
  const packageUrl = new URL("../../package.json", import.meta.url);
  const packageJson = JSON.parse(await readFile(packageUrl, "utf8"));
  return packageJson.version;
}

export async function runCli(args, io = console) {
  let values;

  try {
    ({ values } = parseArgs({
      args,
      allowPositionals: false,
      strict: true,
      options: {
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" }
      }
    }));
  } catch (error) {
    io.error(error.message);
    io.error("Run 'agent-control --help' for usage.");
    return 1;
  }

  if (values.version) {
    io.log(await packageVersion());
    return 0;
  }

  io.log(HELP.trimEnd());
  return 0;
}

export { HELP };
