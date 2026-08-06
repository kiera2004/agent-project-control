const DRIVE_PREFIX = /^[A-Za-z]:/u;

export function normalizeRepositoryPath(value) {
  if (typeof value !== "string" || value.length === 0 || value.includes("\0")) {
    throw new TypeError("Repository path must be a non-empty string without NUL bytes");
  }
  const normalized = value.replaceAll("\\", "/");
  if (normalized.startsWith("/") || DRIVE_PREFIX.test(normalized)) {
    throw new Error(`Repository path must be relative: ${value}`);
  }
  const segments = normalized.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    throw new Error(`Repository path contains an unsafe segment: ${value}`);
  }
  return normalized;
}

function normalizePattern(pattern) {
  return normalizeRepositoryPath(pattern);
}

function escapeRegularExpression(character) {
  return /[\\^$+?.()|{}[\]]/u.test(character) ? `\\${character}` : character;
}

export function repositoryPatternToRegExp(pattern) {
  const normalized = normalizePattern(pattern);
  let source = "^";
  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index];
    if (character === "*" && normalized[index + 1] === "*") {
      if (normalized[index + 2] === "/") {
        source += "(?:.*/)?";
        index += 2;
      } else {
        source += ".*";
        index += 1;
      }
    } else if (character === "*") {
      source += "[^/]*";
    } else if (character === "?") {
      source += "[^/]";
    } else {
      source += escapeRegularExpression(character);
    }
  }
  return new RegExp(`${source}$`, "u");
}

export function pathAllowed(path, patterns) {
  const normalized = normalizeRepositoryPath(path);
  return patterns.some((pattern) => repositoryPatternToRegExp(pattern).test(normalized));
}

function sortedUnique(paths) {
  return [...new Set(paths)].sort((left, right) => left.localeCompare(right));
}

export function evaluateBoundaries({ changedFiles, allowedPaths, forbiddenPaths = [] }) {
  const normalizedFiles = sortedUnique(changedFiles.map(normalizeRepositoryPath));
  return {
    actualChangedFiles: normalizedFiles,
    boundaryViolations: normalizedFiles.filter((path) => !pathAllowed(path, allowedPaths)),
    forbiddenPathViolations: normalizedFiles.filter((path) => pathAllowed(path, forbiddenPaths))
  };
}

export function changedFileClaimsMatch(actualChangedFiles, claimedChangedFiles) {
  try {
    const actual = sortedUnique(actualChangedFiles.map(normalizeRepositoryPath));
    const claimed = sortedUnique(claimedChangedFiles.map(normalizeRepositoryPath));
    return actual.length === claimed.length && actual.every((path, index) => path === claimed[index]);
  } catch {
    return false;
  }
}
