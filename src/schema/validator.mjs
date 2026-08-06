import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import { validateTransitionHistory } from "../core/lifecycle.mjs";

const schemaDirectory = new URL("../../schemas/", import.meta.url);
const schemaFiles = Object.freeze({
  config: "config.schema.json",
  workItem: "work-item.schema.json",
  execution: "execution.schema.json",
  evidence: "evidence.schema.json",
  controllerDecision: "controller-decision.schema.json",
});

let validatorPromise;

async function buildValidators() {
  const ajv = new Ajv({ allErrors: true, strict: true });
  ajv.addFormat("date-time", {
    type: "string",
    validate(value) {
      return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
        && !Number.isNaN(Date.parse(value));
    },
  });
  const schemas = {};
  for (const [name, file] of Object.entries(schemaFiles)) {
    schemas[name] = JSON.parse(await readFile(new URL(file, schemaDirectory), "utf8"));
    ajv.addSchema(schemas[name]);
  }
  return Object.fromEntries(
    Object.entries(schemas).map(([name, schema]) => [name, ajv.getSchema(schema.$id)]),
  );
}

async function validators() {
  validatorPromise ??= buildValidators();
  return validatorPromise;
}

export class SchemaValidationError extends Error {
  constructor(schemaName, errors) {
    const details = errors
      .map(({ instancePath, message }) => `${instancePath || "/"} ${message}`)
      .join("; ");
    super(`${schemaName} validation failed: ${details}`);
    this.name = "SchemaValidationError";
    this.schemaName = schemaName;
    this.errors = structuredClone(errors);
  }
}

export async function validateSchema(schemaName, value) {
  const available = await validators();
  const validate = available[schemaName];
  if (!validate) throw new TypeError(`Unknown schema: ${schemaName}`);
  const valid = validate(value);
  return { valid, errors: valid ? [] : structuredClone(validate.errors ?? []) };
}

export async function assertSchema(schemaName, value) {
  const result = await validateSchema(schemaName, value);
  if (!result.valid) throw new SchemaValidationError(schemaName, result.errors);
  return value;
}

export async function validateExecution(value) {
  const result = await validateSchema("execution", value);
  if (!result.valid) return result;
  if (!validateTransitionHistory(value.transitions, "execution")) {
    return {
      valid: false,
      errors: [{ instancePath: "/transitions", keyword: "lifecycle", message: "contains an illegal execution status transition", params: {} }],
    };
  }
  const expectedStatus = value.transitions.at(-1)?.to ?? "registered";
  if (value.status !== expectedStatus) {
    return {
      valid: false,
      errors: [{ instancePath: "/status", keyword: "lifecycle", message: `must match transition history status ${expectedStatus}`, params: {} }],
    };
  }
  return result;
}

export async function validateExecutorReport(value) {
  const wrapper = {
    machineFacts: {
      commit: null,
      commitExists: false,
      actualChangedFiles: [],
      boundaryViolations: [],
      forbiddenPathViolations: [],
      baseCommitMatched: false,
      worktreeExists: false,
      worktreeClean: false,
      tests: [],
    },
    executorReport: value,
  };
  const result = await validateSchema("evidence", wrapper);
  return {
    valid: result.valid,
    errors: result.errors.map((error) => ({
      ...error,
      instancePath: error.instancePath.replace(/^\/executorReport/, "") || "/",
    })),
  };
}

export const schemaPath = (name) => {
  const file = schemaFiles[name];
  if (!file) throw new TypeError(`Unknown schema: ${name}`);
  return fileURLToPath(new URL(file, schemaDirectory));
};
