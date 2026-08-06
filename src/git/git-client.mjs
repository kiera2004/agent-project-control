import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const READ_ONLY_COMMANDS = new Set([
  "branch",
  "cat-file",
  "diff",
  "ls-files",
  "merge-base",
  "rev-parse",
  "status",
  "symbolic-ref",
  "worktree"
]);

const MUTATING_BRANCH_OPTIONS = new Set(["-d", "-D", "--delete", "-m", "-M", "--move", "-c", "-C", "--copy"]);
const MUTATING_WORKTREE_ACTIONS = new Set(["add", "lock", "move", "prune", "remove", "repair", "unlock"]);

export class GitCommandError extends Error {
  constructor(message, { args, cwd, exitCode, stdout = "", stderr = "", cause } = {}) {
    super(message, { cause });
    this.name = "GitCommandError";
    this.args = args;
    this.cwd = cwd;
    this.exitCode = exitCode;
    this.stdout = stdout;
    this.stderr = stderr;
  }
}

export function normalizeGitPath(value) {
  return value.replaceAll("\\", "/");
}

export function assertReadOnlyGitArgs(args) {
  if (!Array.isArray(args) || args.length === 0 || args.some((argument) => typeof argument !== "string")) {
    throw new TypeError("Git arguments must be a non-empty array of strings");
  }

  const [command, ...options] = args;
  if (!READ_ONLY_COMMANDS.has(command)) {
    throw new GitCommandError(`Git command is not allowed by the read-only client: ${command}`, { args });
  }

  if (command === "branch" && options.some((option) => MUTATING_BRANCH_OPTIONS.has(option))) {
    throw new GitCommandError("Mutating git branch operations are not allowed", { args });
  }

  if (command === "worktree" && options.some((option) => MUTATING_WORKTREE_ACTIONS.has(option))) {
    throw new GitCommandError("Mutating git worktree operations are not allowed", { args });
  }

  return args;
}

export class GitClient {
  constructor({ gitBinary = "git", cwd, env } = {}) {
    this.gitBinary = gitBinary;
    this.cwd = cwd;
    this.env = env;
  }

  async run(args, { cwd = this.cwd, allowExitCodes = [] } = {}) {
    assertReadOnlyGitArgs(args);
    const acceptedExitCodes = new Set([0, ...allowExitCodes]);

    try {
      const result = await execFileAsync(this.gitBinary, args, {
        cwd,
        env: this.env,
        encoding: "utf8",
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true
      });
      return { stdout: result.stdout, stderr: result.stderr, exitCode: 0 };
    } catch (error) {
      const exitCode = typeof error.code === "number" ? error.code : null;
      const stdout = typeof error.stdout === "string" ? error.stdout : "";
      const stderr = typeof error.stderr === "string" ? error.stderr : "";

      if (exitCode !== null && acceptedExitCodes.has(exitCode)) {
        return { stdout, stderr, exitCode };
      }

      throw new GitCommandError(
        `Git command failed${exitCode === null ? "" : ` with exit code ${exitCode}`}: git ${args.join(" ")}`,
        { args: [...args], cwd, exitCode, stdout, stderr, cause: error }
      );
    }
  }
}

export function createGitClient(options) {
  return new GitClient(options);
}
