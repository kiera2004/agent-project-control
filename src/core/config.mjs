import { readFile } from "node:fs/promises";
import YAML from "yaml";
import { assertSchema } from "../schema/validator.mjs";
import { getControlPaths } from "../storage/control-paths.mjs";

export async function parseConfig(source) {
  const config = YAML.parse(source);
  await assertSchema("config", config);
  return config;
}

export async function readConfig(repositoryRoot, controlDir = ".agent-control") {
  const paths = getControlPaths(repositoryRoot, controlDir);
  const config = await parseConfig(await readFile(paths.config, "utf8"));
  if (config.controlDir !== paths.controlDir) {
    throw new Error(`Configured controlDir ${config.controlDir} does not match requested ${paths.controlDir}`);
  }
  return Object.freeze({ config, paths });
}
