import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { execFileSync as ExecFileSyncType } from 'child_process';

vi.mock('child_process', () => ({
  execFileSync: vi.fn(),
}));

import { execFileSync } from 'child_process';
import { collectDiff } from '../git-diff.js';

const mockedExecFileSync = vi.mocked(execFileSync);

// Matches on the space-joined argv so patterns read like the git command line.
function makeExecFileSync(overrides: Record<string, string> = {}): typeof ExecFileSyncType {
  return ((_file: unknown, args: unknown) => {
    const c = (args as string[]).join(' ');
    for (const [pattern, result] of Object.entries(overrides)) {
      if (c.includes(pattern)) return result;
    }
    return '';
  }) as unknown as typeof ExecFileSyncType;
}

describe('collectDiff', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('caps changedFiles at 500 when untracked files are numerous', () => {
    const manyUntrackedFiles = Array.from({ length: 2000 }, (_, i) => `build/output-${i}.o`).join(
      '\n',
    );

    mockedExecFileSync.mockImplementation(
      makeExecFileSync({
        '--name-only': 'src/index.ts\nsrc/utils.ts',
        '--others': manyUntrackedFiles,
        '--cached --name-only': '',
        '--cached': '',
      }),
    );

    const result = collectDiff(null);
    expect(result.changedFiles.length).toBeLessThanOrEqual(500);
  });

  it('deduplicates files before applying the cap', () => {
    // Same file repeated across committed, staged, unstaged, and untracked lists
    const repeated = Array.from({ length: 600 }, (_, i) => `src/file-${i}.ts`).join('\n');

    mockedExecFileSync.mockImplementation(
      makeExecFileSync({
        '--name-only': repeated,
        '--others': repeated,
        '--cached --name-only': repeated,
        '--cached': '',
      }),
    );

    const result = collectDiff(null);
    // Dedup runs before cap, so result should have at most 500 unique entries
    expect(result.changedFiles.length).toBeLessThanOrEqual(500);
    const unique = new Set(result.changedFiles);
    expect(unique.size).toBe(result.changedFiles.length);
  });

  it('excludes doc patterns from changedFiles', () => {
    mockedExecFileSync.mockImplementation(
      makeExecFileSync({
        '--name-only': 'CLAUDE.md\nAGENTS.md\nsrc/index.ts',
        '--others': '',
        '--cached --name-only': '',
        '--cached': '',
      }),
    );

    const result = collectDiff(null);
    expect(result.changedFiles).not.toContain('CLAUDE.md');
    expect(result.changedFiles).not.toContain('AGENTS.md');
    expect(result.changedFiles).toContain('src/index.ts');
  });

  it('reports hasChanges=true when changedFiles are present', () => {
    mockedExecFileSync.mockImplementation(
      makeExecFileSync({
        '--name-only': 'src/app.ts',
        '--others': '',
        '--cached --name-only': '',
        '--cached': '',
      }),
    );

    const result = collectDiff(null);
    expect(result.hasChanges).toBe(true);
  });
});

describe('collectDiff — lastSha handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedExecFileSync.mockImplementation(makeExecFileSync());
  });

  const gitCalls = (): string[][] => mockedExecFileSync.mock.calls.map((c) => c[1] as string[]);

  it.each([
    ['SHA-1', 'a'.repeat(40)],
    ['SHA-256', '0123456789abcdef'.repeat(4)],
    ['abbreviated (7 chars)', 'abc1234'],
    ['uppercase hex', 'ABCDEF1234'],
  ])('uses a valid %s as the diff base', (_label, sha) => {
    collectDiff(sha);
    expect(gitCalls().some((args) => args.includes(`${sha}..HEAD`))).toBe(true);
  });

  it.each([
    ['command separator', 'abc1234; echo pwned'],
    ['command substitution', '$(id)abcdef1'],
    ['backticks', '`id`abcdef1'],
    ['newline', 'abcdef1\nrm -rf /'],
    ['pipe', 'abcdef1|id'],
    ['option injection', '--output=/tmp/pwned'],
    ['non-hex letters', 'ghijklmnop'],
    ['too short', 'abc12'],
    ['too long', 'a'.repeat(65)],
    ['empty string', ''],
    ['range syntax', 'abcdef1..abcdef2'],
  ])('ignores an invalid lastSha (%s) and never passes it to git', (_label, sha) => {
    collectDiff(sha);

    const calls = gitCalls();
    expect(calls.length).toBeGreaterThan(0);
    for (const args of calls) {
      expect(args.some((a) => a.includes(sha) && sha !== '')).toBe(false);
    }
    // Falls back to the "no baseline" path.
    expect(calls.some((args) => args[0] === 'log')).toBe(true);
  });
});

describe('collectDiff — process invocation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedExecFileSync.mockImplementation(makeExecFileSync());
  });

  it('runs git with an argv array and no shell', () => {
    collectDiff('abcdef1234');

    expect(mockedExecFileSync).toHaveBeenCalled();
    for (const call of mockedExecFileSync.mock.calls) {
      const [file, args, options] = call as unknown as [
        string,
        string[],
        { shell?: boolean; windowsHide?: boolean },
      ];
      expect(file).toBe('git');
      expect(Array.isArray(args)).toBe(true);
      expect(options.shell).toBe(false);
      expect(options.windowsHide).toBe(true);
    }
  });
});
