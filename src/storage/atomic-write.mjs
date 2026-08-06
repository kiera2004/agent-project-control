import { copyFile, mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

async function exists(filePath) {
  try {
    const handle = await open(filePath, "r");
    await handle.close();
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

export async function atomicWriteFile(filePath, content, options = {}) {
  const validate = options.validate ?? (() => undefined);
  const overwrite = options.overwrite ?? true;
  const directory = path.dirname(filePath);
  await mkdir(directory, { recursive: true });
  const targetExists = await exists(filePath);
  if (targetExists && !overwrite) throw new Error(`Refusing to overwrite existing file: ${filePath}`);
  await validate(content);

  const nonce = `${process.pid}-${randomUUID()}`;
  const temporaryPath = path.join(directory, `.${path.basename(filePath)}.${nonce}.tmp`);
  const backupPath = `${filePath}.bak`;
  const backupTemporaryPath = `${backupPath}.${nonce}.tmp`;
  let temporaryExists = false;
  let backupTemporaryExists = false;
  try {
    const handle = await open(temporaryPath, "wx", 0o600);
    temporaryExists = true;
    try {
      await handle.writeFile(content, "utf8");
      await handle.sync();
    } finally {
      await handle.close();
    }
    await validate(await readFile(temporaryPath, "utf8"));
    await options.faultInjector?.("after-temp-write");

    if (targetExists) {
      await copyFile(filePath, backupTemporaryPath);
      backupTemporaryExists = true;
      await rename(backupTemporaryPath, backupPath);
      backupTemporaryExists = false;
    }
    await options.faultInjector?.("before-replace");
    await rename(temporaryPath, filePath);
    temporaryExists = false;
  } finally {
    if (temporaryExists) await unlink(temporaryPath).catch(() => undefined);
    if (backupTemporaryExists) await unlink(backupTemporaryPath).catch(() => undefined);
  }
}

export async function atomicWriteJson(filePath, value, options = {}) {
  const validateValue = options.validate ?? (() => undefined);
  await validateValue(value);
  const content = `${JSON.stringify(value, null, 2)}\n`;
  return atomicWriteFile(filePath, content, {
    ...options,
    async validate(serialized) {
      const parsed = JSON.parse(serialized);
      await validateValue(parsed);
    },
  });
}
