import { mkdir, open, readFile, stat, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function removeIfStale(lockPath, staleMs, now) {
  try {
    const facts = await stat(lockPath);
    if (now() - facts.mtimeMs <= staleMs) return false;
    await unlink(lockPath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return true;
    throw error;
  }
}

export async function acquireFileLock(lockPath, options = {}) {
  const timeoutMs = options.timeoutMs ?? 5_000;
  const staleMs = options.staleMs ?? 30_000;
  const pollMs = options.pollMs ?? 25;
  const now = options.now ?? Date.now;
  if (timeoutMs < 0 || staleMs < 0 || pollMs < 1) throw new RangeError("Invalid lock timing options");
  const startedAt = now();
  const token = randomUUID();
  await mkdir(path.dirname(lockPath), { recursive: true });

  while (true) {
    try {
      const handle = await open(lockPath, "wx", 0o600);
      try {
        await handle.writeFile(`${JSON.stringify({ token, pid: process.pid, acquiredAt: new Date(now()).toISOString() })}\n`, "utf8");
        await handle.sync();
      } finally {
        await handle.close();
      }
      let released = false;
      return {
        path: lockPath,
        token,
        async release() {
          if (released) return;
          released = true;
          try {
            const current = JSON.parse(await readFile(lockPath, "utf8"));
            if (current.token !== token) return;
            await unlink(lockPath);
          } catch (error) {
            if (error.code !== "ENOENT") throw error;
          }
        },
      };
    } catch (error) {
      if (error.code !== "EEXIST" && error.code !== "EPERM") throw error;
      if (error.code === "EPERM") {
        try {
          await stat(lockPath);
        } catch (statError) {
          if (statError.code === "ENOENT") continue;
          throw error;
        }
      }
      if (await removeIfStale(lockPath, staleMs, now)) continue;
      if (now() - startedAt >= timeoutMs) {
        throw new Error(`Timed out acquiring file lock: ${lockPath}`);
      }
      await delay(Math.min(pollMs, Math.max(1, timeoutMs - (now() - startedAt))));
    }
  }
}

export async function withFileLock(lockPath, callback, options) {
  const lock = await acquireFileLock(lockPath, options);
  try {
    return await callback();
  } finally {
    await lock.release();
  }
}
