import fs from 'fs';
import path from 'path';

export function sanitizePath(component: string): string {
  const cleaned = component
    .replace(/\.\./g, '')
    .replace(/[/\\]/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) {
    throw new Error(`Invalid path component: ${component}`);
  }
  return cleaned;
}

const MAX_FILENAME_LENGTH = 255;
// Device names are reserved on Windows even with an extension (e.g. "nul.md").
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
// Control characters (including NUL and newlines), path separators, drive/stream
// separators and characters Windows forbids in file names.
const UNSAFE_FILENAME_CHARS = /[\u0000-\u001f\u007f/\\:<>"|?*]/;

/**
 * Validates a single path segment supplied by an untrusted source (LLM output,
 * state files). Rejects instead of rewriting so the preview, the backup and the
 * write all agree on the exact same path.
 */
export function assertSafeFilename(name: unknown, label = 'filename'): string {
  if (typeof name !== 'string' || name.length === 0) {
    throw new Error(`Invalid ${label}: expected a non-empty string`);
  }
  const shown = JSON.stringify(name.length > 80 ? `${name.slice(0, 80)}…` : name);
  if (name.length > MAX_FILENAME_LENGTH) {
    throw new Error(`Invalid ${label} ${shown}: too long`);
  }
  if (UNSAFE_FILENAME_CHARS.test(name)) {
    throw new Error(`Invalid ${label} ${shown}: contains a path separator or unsafe character`);
  }
  // "." / ".." / "..." — and the same with trailing spaces, which Windows strips.
  if (/^[. ]+$/.test(name)) {
    throw new Error(`Invalid ${label} ${shown}: path traversal segment`);
  }
  // Windows silently drops trailing dots and spaces, so "foo. " aliases "foo".
  if (/[. ]$/.test(name)) {
    throw new Error(`Invalid ${label} ${shown}: trailing dot or space`);
  }
  if (WINDOWS_RESERVED_NAME.test(name)) {
    throw new Error(`Invalid ${label} ${shown}: reserved device name`);
  }
  return name;
}

function isWithin(base: string, target: string): boolean {
  const rel = path.relative(base, target);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

const MAX_SYMLINK_DEPTH = 40;

/**
 * Canonical form of `p` even when its tail does not exist yet: resolves symlinks
 * in the nearest existing ancestor and re-attaches the missing segments. A
 * dangling symlink is followed explicitly, because writing through one creates
 * its target.
 */
function canonicalize(p: string, depth = 0): string {
  if (depth > MAX_SYMLINK_DEPTH) {
    throw new Error(`Too many levels of symbolic links: ${p}`);
  }
  try {
    return fs.realpathSync(p);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    // Anything other than "does not exist" (ELOOP, EACCES, ...) fails closed.
    if (code !== 'ENOENT' && code !== 'ENOTDIR') throw err;
  }

  let isLink = false;
  try {
    isLink = fs.lstatSync(p)?.isSymbolicLink() === true;
  } catch {
    /* nothing at this path */
  }
  if (isLink) {
    return canonicalize(path.resolve(path.dirname(p), fs.readlinkSync(p)), depth + 1);
  }

  const parent = path.dirname(p);
  if (parent === p) return p;
  return path.join(canonicalize(parent, depth + 1), path.basename(p));
}

/**
 * Throws unless `targetPath` (resolved against `allowedBaseDir`) stays inside
 * `allowedBaseDir` both lexically and after resolving symlinks. Works for
 * targets whose directories do not exist yet. Returns the resolved path.
 */
export function assertPathWithinDir(targetPath: string, allowedBaseDir: string): string {
  if (typeof targetPath !== 'string' || targetPath.includes('\0')) {
    throw new Error('Path traversal detected: invalid path');
  }
  const base = path.resolve(allowedBaseDir);
  const resolved = path.resolve(base, targetPath);
  const escape = () =>
    new Error(`Path traversal detected: ${targetPath} escapes ${allowedBaseDir}`);

  if (!isWithin(base, resolved)) throw escape();

  let realBase: string;
  let realTarget: string;
  try {
    realBase = canonicalize(base);
    realTarget = canonicalize(resolved);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Path traversal')) throw err;
    throw new Error(
      `Path traversal detected: cannot verify ${targetPath} within ${allowedBaseDir} (${
        err instanceof Error ? err.message : String(err)
      })`,
    );
  }
  if (!isWithin(realBase, realTarget)) throw escape();
  return resolved;
}

/** Writers address files relative to the project root, which is the cwd. */
export function assertWithinCwd(targetPath: string): string {
  return assertPathWithinDir(targetPath, process.cwd());
}

const KNOWN_PREFIX_PATTERNS: [RegExp, string][] = [
  // Anthropic (before generic sk- pattern)
  [/sk-ant-[A-Za-z0-9_-]{20,}/g, '[REDACTED]'],
  // AWS access key IDs
  [/AKIA[0-9A-Z]{16}/g, '[REDACTED]'],
  // AWS secret keys in assignments
  [/(?:aws)?_?secret_?(?:access)?_?key\s*[:=]\s*['"]?[A-Za-z0-9/+=]{40}['"]?/gi, '[REDACTED]'],
  // GitHub tokens (PAT, OAuth, server, app install, fine-grained)
  [/gh[pousr]_[A-Za-z0-9_]{36,}/g, '[REDACTED]'],
  [/github_pat_[A-Za-z0-9_]{22,}/g, '[REDACTED]'],
  // Stripe keys
  [/[sr]k_(live|test)_[A-Za-z0-9]{20,}/g, '[REDACTED]'],
  // Slack tokens
  [/xox[bpsar]-[A-Za-z0-9-]{10,}/g, '[REDACTED]'],
  // JWTs (3-segment base64url)
  [/eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/g, '[REDACTED]'],
  // OpenAI keys (after sk-ant- to avoid false match)
  [/sk-[A-Za-z0-9-]{20,}/g, '[REDACTED]'],
  // Google API keys
  [/AIza[A-Za-z0-9_-]{35}/g, '[REDACTED]'],
  // Bearer tokens
  [/[Bb]earer\s+[A-Za-z0-9_\-.]{20,}/g, '[REDACTED]'],
  // PEM private keys
  [/-----BEGIN[A-Z ]+KEY-----[\s\S]+?-----END[A-Z ]+KEY-----/g, '[REDACTED]'],
  // Database connection strings with credentials
  [/(postgresql|mysql|mongodb(\+srv)?|redis|amqp):\/\/[^@\s]+:[^@\s]+@[^\s'"]+/g, '[REDACTED]'],
  // GitLab tokens
  [/glpat-[a-zA-Z0-9_-]{20,}/g, '[REDACTED]'],
];

const SENSITIVE_ASSIGNMENT =
  /(?:api[_-]?key|secret[_-]?key|password|token|credential|auth[_-]?token|private[_-]?key|database[_-]?url|connection[_-]?string)\s*[:=]\s*['"]?([^\s'"]{8,500})['"]?/gi;

export function sanitizeSecrets(text: string): string {
  let result = text;

  for (const [pattern, replacement] of KNOWN_PREFIX_PATTERNS) {
    result = result.replace(pattern, replacement);
  }

  result = result.replace(SENSITIVE_ASSIGNMENT, (match, value: string) =>
    match.replace(value, '[REDACTED]'),
  );

  return result;
}
