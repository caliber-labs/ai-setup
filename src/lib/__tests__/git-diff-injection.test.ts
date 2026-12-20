import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { collectDiff } from '../git-diff.js';

// Real git, real filesystem: proves a hostile lastRefreshSha cannot run a command.
describe('collectDiff with a hostile lastRefreshSha (real git)', () => {
  let repo: string;
  let originalCwd: string;
  let firstSha: string;

  const git = (...args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@example.com',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd: repo, encoding: 'utf-8', windowsHide: true },
    ).trim();

  beforeAll(() => {
    originalCwd = process.cwd();
    repo = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'caliber-gitdiff-')));
    git('init', '-q');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
    git('add', '.');
    git('commit', '-q', '-m', 'first');
    firstSha = git('rev-parse', 'HEAD');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'two\n');
    git('add', '.');
    git('commit', '-q', '-m', 'second');
    process.chdir(repo);
  });

  afterAll(() => {
    process.chdir(originalCwd);
    fs.rmSync(repo, { recursive: true, force: true });
  });

  it('uses a valid sha as the diff base', () => {
    const result = collectDiff(firstSha);
    expect(result.changedFiles).toContain('b.txt');
    expect(result.changedFiles).not.toContain('a.txt');
  });

  it('accepts an abbreviated sha', () => {
    expect(collectDiff(firstSha.slice(0, 7)).changedFiles).toContain('b.txt');
  });

  beforeEach(() => {
    fs.rmSync(path.join(repo, 'PWNED'), { force: true });
  });

  it.each([
    // Each payload ends by commenting out the "..HEAD" suffix git is given, so a
    // vulnerable shell invocation creates exactly ./PWNED.
    ['semicolon (sh)', 'abc1234; touch PWNED #'],
    ['ampersand (cmd.exe)', 'abc1234 & echo x> PWNED & rem '],
    ['command substitution', '$(touch PWNED)'],
    ['backticks', '`touch PWNED`'],
    ['newline', 'abc1234\ntouch PWNED #'],
    ['pipe', 'abc1234 | touch PWNED #'],
    ['quote breakout', 'abc1234" ; touch PWNED ; "'],
  ])('does not execute an injected command (%s)', (_l, payload) => {
    const result = collectDiff(payload);

    expect(fs.existsSync(path.join(repo, 'PWNED'))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), 'PWNED'))).toBe(false);
    // Treated as "no baseline" rather than failing the refresh.
    expect(result).toBeDefined();
  });

  it('does not let option-looking input write files through git', () => {
    const target = path.join(repo, 'dumped.patch');
    collectDiff(`--output=${target}`);
    expect(fs.existsSync(target)).toBe(false);
  });
});
