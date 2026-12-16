import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

vi.mock('../hook-launcher.js', () => ({
  hasStaleCaliberPath: () => false,
  resolveCursorHookInvoker: () => 'caliber',
  resolveHookInvoker: () => 'caliber',
}));

import {
  areCursorLearningHooksInstalled,
  installCursorLearningHooks,
  migrateCursorPromptHookEvent,
  removeCursorLearningHooks,
} from '../learning-hooks.js';

const HOOKS_FILE = path.join('.cursor', 'hooks.json');

type Hooks = Record<string, Array<{ command: string }>>;

function writeHooks(hooks: Hooks): void {
  fs.mkdirSync('.cursor', { recursive: true });
  fs.writeFileSync(HOOKS_FILE, JSON.stringify({ version: 1, hooks }, null, 2));
}

function readHooks(): Hooks {
  return JSON.parse(fs.readFileSync(HOOKS_FILE, 'utf-8')).hooks;
}

describe('Cursor learning hooks', () => {
  let originalCwd: string;
  let dir: string;

  beforeEach(() => {
    originalCwd = process.cwd();
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caliber-cursor-hooks-'));
    process.chdir(dir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('installs the prompt hook under beforeSubmitPrompt, which Cursor accepts', () => {
    installCursorLearningHooks();

    const hooks = readHooks();
    expect(hooks.beforeSubmitPrompt).toEqual([{ command: 'caliber learn observe --prompt' }]);
    expect(hooks).not.toHaveProperty('userPromptSubmit');
  });

  it('moves an existing userPromptSubmit hook and keeps other tools on that event', () => {
    writeHooks({
      userPromptSubmit: [
        { command: 'caliber learn observe --prompt' },
        { command: 'other-tool on-prompt' },
      ],
      postToolUse: [{ command: 'caliber learn observe' }],
    });

    expect(migrateCursorPromptHookEvent()).toBe(true);

    const hooks = readHooks();
    expect(hooks.beforeSubmitPrompt).toEqual([{ command: 'caliber learn observe --prompt' }]);
    expect(hooks.userPromptSubmit).toEqual([{ command: 'other-tool on-prompt' }]);
    expect(hooks.postToolUse).toEqual([{ command: 'caliber learn observe' }]);
  });

  it('drops the legacy event when only caliber used it, without duplicating', () => {
    writeHooks({
      userPromptSubmit: [{ command: 'caliber learn observe --prompt' }],
      beforeSubmitPrompt: [{ command: 'caliber learn observe --prompt' }],
    });

    migrateCursorPromptHookEvent();

    const hooks = readHooks();
    expect(hooks).not.toHaveProperty('userPromptSubmit');
    expect(hooks.beforeSubmitPrompt).toHaveLength(1);
  });

  it('does nothing when there is no hooks file or no legacy entry', () => {
    expect(migrateCursorPromptHookEvent()).toBe(false);
    expect(fs.existsSync(HOOKS_FILE)).toBe(false);

    writeHooks({ userPromptSubmit: [{ command: 'other-tool on-prompt' }] });
    const before = fs.readFileSync(HOOKS_FILE, 'utf-8');
    expect(migrateCursorPromptHookEvent()).toBe(false);
    expect(fs.readFileSync(HOOKS_FILE, 'utf-8')).toBe(before);
  });

  it('reports a legacy install as installed only after the reinstall repairs it', () => {
    writeHooks({
      postToolUse: [{ command: 'caliber learn observe' }],
      postToolUseFailure: [{ command: 'caliber learn observe --failure' }],
      userPromptSubmit: [{ command: 'caliber learn observe --prompt' }],
      sessionEnd: [{ command: 'caliber learn finalize --auto' }],
    });
    expect(areCursorLearningHooksInstalled()).toBe(false);

    const result = installCursorLearningHooks();

    expect(result).toEqual({ installed: true, alreadyInstalled: false });
    expect(areCursorLearningHooksInstalled()).toBe(true);
    expect(readHooks()).not.toHaveProperty('userPromptSubmit');
  });

  it('removes a legacy prompt hook too', () => {
    writeHooks({ userPromptSubmit: [{ command: 'caliber learn observe --prompt' }] });

    expect(removeCursorLearningHooks()).toEqual({ removed: true, notFound: false });
    expect(readHooks()).toEqual({});
  });
});
