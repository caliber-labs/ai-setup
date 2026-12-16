import fs from 'fs';
import os from 'os';
import path from 'path';
import { isNpxResolution, resolveCaliber, resolveCaliberHookInvoker } from './resolve-caliber.js';
import { CALIBER_GIT_HOOK_ENV } from './subprocess-sentinel.js';

export const HOOK_LAUNCHER_SHELL_PATH = '$HOME/.caliber/bin/caliber';
// Only $HOME is quoted so that isCaliberCommand still matches the /caliber suffix.
const HOOK_LAUNCHER_COMMAND = '"$HOME"/.caliber/bin/caliber';

const VERSION_MANAGED_PATH =
  /\/(?:\.nvm\/versions\/node|\.fnm\/node-versions|\.local\/share\/fnm\/node-versions|fnm_multishells|\.asdf\/installs|\.local\/share\/mise\/installs|Library\/Application Support\/fnm\/node-versions|\.nodenv\/versions)\//;

// Because $HOME/x and @rely-ai/caliber are not baked paths, lookbehind skips them.
const BAKED_CALIBER_PATH = /(?<![\w$}@.-]|\$HOME")\/[^\s"'`$():]+\/caliber(?=[\s"'`)]|$)/gm;
const QUOTED_DIR_CALIBER_PATH = /"(\/[^"]+)"\/caliber/g;
const QUOTED_CALIBER_PATH = /"(\/[^"]*\/caliber)"/g;
// Because a word after a space cannot start with /, - or @, wrappers and npx never match.
const UNQUOTED_COMMAND_PATH = /^(\/(?:[^\s/]+(?: [^\s/@-][^\s/]*)*\/)+caliber)(?=\s|$)/gm;

// Relative PATH entries are skipped so that a repo cannot pick the binary.
// npx is absent so that hooks never run unpinned registry code.
const GENERATED_MARKER = 'caliber:generated-hook-launcher';
function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

// The launcher lives in this machine's home, not the repo, so it may carry
// the path install resolved: the last resort for git clients that run hooks
// with a PATH that has neither Homebrew nor a Node version manager.
function hookLauncherScript(installedPath: string | null): string {
  const knownPath = installedPath ? shellQuote(installedPath) : "''";
  return `#!/bin/sh
: ${GENERATED_MARKER}
is_generated_launcher() {
  second_line=""
  { IFS= read -r first_line; IFS= read -r second_line; } 2>/dev/null < "$1"
  [ "$second_line" = ": ${GENERATED_MARKER}" ]
}
caliber_bin=""
absolute_path=""
set -f
old_ifs=$IFS
IFS=:
for dir in $PATH; do
  [ "\${dir#/}" = "$dir" ] && continue
  absolute_path="$absolute_path$dir:"
  [ -n "$caliber_bin" ] && continue
  [ -f "$dir/caliber" ] && [ -x "$dir/caliber" ] || continue
  is_generated_launcher "$dir/caliber" && continue
  caliber_bin="$dir/caliber"
done
IFS=$old_ifs
set +f
PATH="\${absolute_path}/usr/bin:/bin"
export PATH
if [ -z "$caliber_bin" ]; then
  caliber_bin=$(
    for candidate in "$HOME"/.nvm/versions/node/v*/bin/caliber \\
      "$HOME"/.local/share/fnm/node-versions/v*/installation/bin/caliber \\
      "$HOME"/.fnm/node-versions/v*/installation/bin/caliber \\
      "$HOME/Library/Application Support/fnm/node-versions"/v*/installation/bin/caliber \\
      "$HOME"/.asdf/installs/nodejs/[0-9]*/bin/caliber \\
      "$HOME"/.local/share/mise/installs/node/[0-9]*/bin/caliber \\
      "$HOME"/.nodenv/versions/[0-9]*/bin/caliber; do
      [ -f "$candidate" ] && [ -x "$candidate" ] || continue
      version=\${candidate%/bin/caliber}
      version=\${version%/installation}
      version=\${version##*/}
      printf '%s\\t%s\\n' "\${version#v}" "$candidate"
    done | sort -V | tail -n 1 | cut -f 2
  )
fi
installed_path=${knownPath}
if [ -z "$caliber_bin" ] && [ -n "$installed_path" ] && [ -f "$installed_path" ] && [ -x "$installed_path" ] \\
  && ! is_generated_launcher "$installed_path"; then
  caliber_bin=$installed_path
fi
if [ -z "$caliber_bin" ]; then
  echo "caliber: not found, run: npm install -g @rely-ai/caliber" >&2
  # The pre-commit hook must fail so it prints its "refresh skipped" warning;
  # agent hooks stay quiet for teammates who never installed caliber.
  [ "$${CALIBER_GIT_HOOK_ENV}" = 1 ] && exit 127
  exit 0
fi
PATH="\${caliber_bin%/*}:$PATH"
exec "$caliber_bin" "$@"
`;
}

function launcherAbsolutePath(): string {
  return path.join(os.homedir(), '.caliber', 'bin', 'caliber');
}

// Every absolute install gets the launcher, not only version-managed ones, so
// the hook files a repo commits read the same on every teammate's machine.
function usesHookLauncher(resolved: string): boolean {
  if (process.platform === 'win32' || isNpxResolution()) return false;
  return path.isAbsolute(resolved);
}

function writeHookLauncher(target: string, content: string): void {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  writeExecutableAtomically(target, content);
}

/** Write then rename, so a hook already running keeps reading the old file. */
export function writeExecutableAtomically(target: string, content: string): void {
  const temporary = `${target}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temporary, content);
    fs.chmodSync(temporary, 0o755);
    fs.renameSync(temporary, target);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function ensureHookLauncher(resolved: string): boolean {
  const target = launcherAbsolutePath();
  const script = hookLauncherScript(resolved === target ? null : resolved);
  try {
    const existing = fs.existsSync(target) ? fs.readFileSync(target, 'utf-8') : null;
    // Unmarked launchers stay untouched so that local wrappers survive reinstalls.
    const keepExisting =
      existing !== null && (existing === script || !existing.includes(GENERATED_MARKER));
    if (!keepExisting) writeHookLauncher(target, script);
    return true;
  } catch {
    return false;
  }
}

export function resolveHookBinary(): string {
  const resolved = resolveCaliber();
  if (!usesHookLauncher(resolved)) return resolved;
  // Because an unwritable home must not break install, keep the resolved path.
  return ensureHookLauncher(resolved) ? HOOK_LAUNCHER_SHELL_PATH : resolved;
}

export function resolveHookCommand(): string {
  const binary = resolveHookBinary();
  return binary === HOOK_LAUNCHER_SHELL_PATH ? HOOK_LAUNCHER_COMMAND : binary;
}

export function resolveHookInvoker(): string {
  const binary = resolveHookBinary();
  return binary === HOOK_LAUNCHER_SHELL_PATH ? HOOK_LAUNCHER_COMMAND : resolveCaliberHookInvoker();
}

/** Cursor runs hook commands through a shell, so $HOME expands there too (3.32). */
export function resolveCursorHookInvoker(): string {
  return resolveHookInvoker();
}

function isLauncherUnusable(): boolean {
  if (!fs.existsSync(launcherAbsolutePath())) return true;
  // A bare name means which failed, so that it says nothing about the install.
  const resolved = resolveCaliber();
  return resolved !== 'caliber' && !usesHookLauncher(resolved);
}

function isStaleCaliberPath(candidate: string): boolean {
  const launcherInUse = resolveHookBinary() === HOOK_LAUNCHER_SHELL_PATH;
  // With the launcher in use, this machine's own install path and the launcher
  // spelled out become the $HOME form, so committed files match every machine.
  // Paths from other machines are dead here and caught below.
  if (candidate === launcherAbsolutePath()) return launcherInUse || isLauncherUnusable();
  if (launcherInUse && candidate === resolveCaliber()) return true;
  // Because no better binary exists, the path install would write again is not stale.
  // resolveHookBinary() may create the launcher: call this only from installers.
  if (candidate === resolveCaliber() && resolveHookBinary() === candidate) return false;
  return VERSION_MANAGED_PATH.test(candidate) || !fs.existsSync(candidate);
}

function referencesUnusableLauncher(text: string): boolean {
  const referencesLauncher =
    text.includes(HOOK_LAUNCHER_SHELL_PATH) || text.includes(HOOK_LAUNCHER_COMMAND);
  return referencesLauncher && isLauncherUnusable();
}

export function hasStaleCaliberPath(text: string): boolean {
  if (process.platform === 'win32') return false;
  if (referencesUnusableLauncher(text)) return true;
  const bakedPaths = [...text.matchAll(BAKED_CALIBER_PATH)].map(([candidate]) => candidate);
  const quotedDirPaths = [...text.matchAll(QUOTED_DIR_CALIBER_PATH)].map(
    ([, directory]) => `${directory}/caliber`,
  );
  const quotedPaths = [...text.matchAll(QUOTED_CALIBER_PATH)].map(([, candidate]) => candidate);
  const commandPaths = [...text.matchAll(UNQUOTED_COMMAND_PATH)].map(([, candidate]) => candidate);
  const stale = [...bakedPaths, ...quotedDirPaths, ...quotedPaths, ...commandPaths].some(
    isStaleCaliberPath,
  );
  // Hooks that need no rewrite still get the launcher's install-time path
  // refreshed, so a move from nvm to Homebrew updates the last-resort path.
  if (!stale) resolveHookBinary();
  return stale;
}
