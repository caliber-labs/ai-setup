import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { CALIBER_DIR } from '../constants.js';
import { isValidGitSha } from './git-sha.js';

const STATE_FILE = path.join(CALIBER_DIR, '.caliber-state.json');

interface CaliberState {
  // Optional on read: an invalid or tampered value is dropped by readState().
  lastRefreshSha?: string;
  lastRefreshTimestamp?: string;
  targetAgent?: ('claude' | 'cursor' | 'codex' | 'opencode' | 'github-copilot')[];
}

function normalizeTargetAgent(value: unknown): ('claude' | 'cursor' | 'codex' | 'opencode' | 'github-copilot')[] | undefined {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    if (value === 'both') return ['claude', 'cursor'];
    if (['claude', 'cursor', 'codex', 'opencode', 'github-copilot'].includes(value)) return [value as 'claude' | 'cursor' | 'codex' | 'opencode' | 'github-copilot'];
  }
  return undefined;
}

export function readState(): CaliberState | null {
  try {
    if (!fs.existsSync(STATE_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (raw.targetAgent) raw.targetAgent = normalizeTargetAgent(raw.targetAgent);
    // The state file lives in the working tree, so treat it as untrusted input:
    // the sha ends up in git arguments. An empty string is what init writes
    // outside a git repo and simply means "no baseline".
    if (!isValidGitSha(raw.lastRefreshSha)) delete raw.lastRefreshSha;
    return raw;
  } catch {
    return null;
  }
}

export function writeState(state: CaliberState): void {
  if (!fs.existsSync(CALIBER_DIR)) {
    fs.mkdirSync(CALIBER_DIR, { recursive: true });
  }
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

export function getCurrentHeadSha(): string | null {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      shell: false,
    }).trim();
  } catch {
    return null;
  }
}
