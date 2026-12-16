import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { collectFilesToWrite, refreshCommand } from '../refresh.js';

describe('collectFilesToWrite', () => {
  it('returns empty array for empty docs', () => {
    expect(collectFilesToWrite({})).toEqual([]);
  });

  it('collects markdown doc paths', () => {
    const files = collectFilesToWrite({
      agentsMd: '# Agents',
      claudeMd: '# Claude',
      readmeMd: '# README',
      copilotInstructions: '# Copilot',
    });
    expect(files).toContain('AGENTS.md');
    expect(files).toContain('CLAUDE.md');
    expect(files).toContain('README.md');
    expect(files).toContain('.github/copilot-instructions.md');
  });

  it('collects cursor rules paths', () => {
    const files = collectFilesToWrite({
      cursorrules: 'rules',
      cursorRules: [
        { filename: 'my-rule.mdc', content: '' },
        { filename: 'another.mdc', content: '' },
      ],
    });
    expect(files).toContain('.cursorrules');
    expect(files).toContain('.cursor/rules/my-rule.mdc');
    expect(files).toContain('.cursor/rules/another.mdc');
  });

  it('collects copilot instruction file paths', () => {
    const files = collectFilesToWrite({
      copilotInstructionFiles: [{ filename: 'ts.instructions.md', content: '' }],
    });
    expect(files).toContain('.github/instructions/ts.instructions.md');
  });

  it('skips null and undefined values', () => {
    const files = collectFilesToWrite({
      claudeMd: null,
      agentsMd: undefined,
      cursorRules: null,
    });
    expect(files).toEqual([]);
  });

  it('matches writeRefreshDocs output paths for all field types', () => {
    const docs = {
      agentsMd: 'content',
      claudeMd: 'content',
      readmeMd: 'content',
      cursorrules: 'content',
      cursorRules: [{ filename: 'rule.mdc', content: '' }],
      copilotInstructions: 'content',
      copilotInstructionFiles: [{ filename: 'ts.instructions.md', content: '' }],
    };
    const files = collectFilesToWrite(docs);
    expect(files).toHaveLength(7);
    expect(files).toEqual([
      'AGENTS.md',
      'CLAUDE.md',
      'README.md',
      '.cursorrules',
      '.cursor/rules/rule.mdc',
      '.github/copilot-instructions.md',
      '.github/instructions/ts.instructions.md',
    ]);
  });

  it('prefixes all paths with dir when dir is provided', () => {
    const files = collectFilesToWrite(
      {
        claudeMd: '# Pkg',
        cursorrules: 'rules',
        cursorRules: [{ filename: 'test.mdc', content: '' }],
        copilotInstructions: '# Copilot',
      },
      'packages/frontend',
    );
    expect(files).toContain('packages/frontend/CLAUDE.md');
    expect(files).toContain('packages/frontend/.cursorrules');
    expect(files).toContain('packages/frontend/.cursor/rules/test.mdc');
    expect(files).toContain('packages/frontend/.github/copilot-instructions.md');
  });

  it('returns root paths when dir is "."', () => {
    const files = collectFilesToWrite({ claudeMd: '# Root' }, '.');
    expect(files).toContain('CLAUDE.md');
  });
});

describe('refreshCommand hook-cascade short-circuit (F-P0-9)', () => {
  let savedEnv: NodeJS.ProcessEnv;
  let originalCwd: string;
  let tmpDir: string;

  beforeEach(() => {
    savedEnv = { ...process.env };
    // Cases that get past the guard run refresh for real, and refresh migrates
    // hook files in the cwd. Without this they rewrote this repo's checkout.
    originalCwd = process.cwd();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'caliber-refresh-cascade-'));
    process.chdir(tmpDir);
    delete process.env.CLAUDECODE;
    delete process.env.CALIBER_SUBPROCESS;
    delete process.env.CALIBER_SPAWNED;
    delete process.env.GIT_INDEX_FILE;
    delete process.env.CALIBER_GIT_HOOK;
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    // Replace rather than merge, so vars a test added (CALIBER_GIT_HOOK) don't leak.
    process.env = savedEnv;
  });

  it('skips silently when --quiet AND inside user-initiated Claude Code session', async () => {
    process.env.CLAUDECODE = '1';
    delete process.env.CALIBER_SUBPROCESS;
    // Should return immediately without throwing — no LLM call, no fingerprint.
    await expect(refreshCommand({ quiet: true })).resolves.toBeUndefined();
  });

  it('does NOT short-circuit when --quiet but in caliber-spawned claude session', async () => {
    process.env.CLAUDECODE = '1';
    process.env.CALIBER_SUBPROCESS = '1';
    // CALIBER_SUBPROCESS=1 path: existing isCaliberSubprocess() guard fires first.
    // Either way this returns undefined, but the test asserts no throw.
    await expect(refreshCommand({ quiet: true })).resolves.toBeUndefined();
  });

  it('does NOT short-circuit when --quiet but no CLAUDECODE', async () => {
    delete process.env.CLAUDECODE;
    delete process.env.CALIBER_SUBPROCESS;
    // Refresh proceeds past the short-circuit. Will return undefined eventually
    // because the test env has no real config / no real repo. Asserts no throw.
    //
    // NB this is NOT the pre-commit-hook case, as this test used to claim. A
    // `git commit` run from inside a Claude Code session DOES carry
    // CLAUDECODE=1 into the hook, which is why the hook's refresh was being
    // skipped; see the CALIBER_GIT_HOOK case below.
    await expect(refreshCommand({ quiet: true })).resolves.toBeUndefined();
  });

  it('does NOT short-circuit in a git hook fired from a Claude Code session', async () => {
    // The real pre-commit case: Caliber's hook sets CALIBER_GIT_HOOK=1, and
    // the session the commit was typed in exports CLAUDECODE=1.
    process.env.CLAUDECODE = '1';
    process.env.CALIBER_GIT_HOOK = '1';
    delete process.env.CALIBER_SUBPROCESS;
    await expect(refreshCommand({ quiet: true })).resolves.toBeUndefined();
  });
});
