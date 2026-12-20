import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { readState, writeState } from '../state.js';

describe('readState — lastRefreshSha validation', () => {
  let dir: string;
  let originalCwd: string;

  const writeRaw = (content: string) => {
    fs.mkdirSync('.caliber', { recursive: true });
    fs.writeFileSync('.caliber/.caliber-state.json', content);
  };
  const writeJson = (value: unknown) => writeRaw(JSON.stringify(value));

  beforeEach(() => {
    originalCwd = process.cwd();
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'caliber-state-')));
    process.chdir(dir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it.each([
    ['SHA-1', 'a'.repeat(40)],
    ['SHA-256', '0123456789abcdef'.repeat(4)],
    ['abbreviated', 'abc1234'],
    ['uppercase', 'ABCDEF1234567890'],
  ])('keeps a valid %s', (_l, sha) => {
    writeJson({ lastRefreshSha: sha, lastRefreshTimestamp: '2026-01-01T00:00:00.000Z' });
    expect(readState()?.lastRefreshSha).toBe(sha);
  });

  it.each([
    ['command separator', 'abc1234; echo pwned'],
    ['command substitution', '$(id)'],
    ['backticks', '`id`'],
    ['embedded newline', 'abcdef1\ncat /etc/passwd'],
    ['pipe and redirect', 'abcdef1 | sh > /tmp/x'],
    ['ampersand (cmd.exe)', 'abcdef1 & calc'],
    ['option injection', '--output=/tmp/pwned'],
    ['non-hex letters', 'zzzzzzzz'],
    ['too short', 'abc123'],
    ['too long', 'a'.repeat(65)],
    ['whitespace padded', ' abcdef1 '],
    ['empty string (written by init outside a repo)', ''],
    ['number', 12345678],
    ['object', { sha: 'abcdef1' }],
    ['array', ['abcdef1']],
    ['null', null],
  ])('drops an invalid sha (%s) without failing the read', (_l, value) => {
    writeJson({
      lastRefreshSha: value,
      lastRefreshTimestamp: '2026-01-01T00:00:00.000Z',
      targetAgent: 'claude',
    });

    const state = readState();
    expect(state).not.toBeNull();
    expect(state?.lastRefreshSha).toBeUndefined();
    // The rest of a legitimate-looking state survives.
    expect(state?.lastRefreshTimestamp).toBe('2026-01-01T00:00:00.000Z');
    expect(state?.targetAgent).toEqual(['claude']);
  });

  it('handles a state file with no sha at all', () => {
    writeJson({ lastRefreshTimestamp: '2026-01-01T00:00:00.000Z' });
    expect(readState()?.lastRefreshSha).toBeUndefined();
  });

  it.each([
    ['missing file', null],
    ['malformed JSON', '{not json'],
    ['JSON null', 'null'],
    ['JSON array', '[]'],
    ['JSON string', '"abcdef1"'],
  ])('returns null for %s', (_l, raw) => {
    if (raw !== null) writeRaw(raw);
    expect(readState()).toBeNull();
  });

  it('round-trips what writeState produces', () => {
    writeState({
      lastRefreshSha: 'f'.repeat(40),
      lastRefreshTimestamp: '2026-01-01T00:00:00.000Z',
    });
    expect(readState()?.lastRefreshSha).toBe('f'.repeat(40));
  });
});
