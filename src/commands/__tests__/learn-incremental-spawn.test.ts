import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { LearningState } from '../../learner/storage.js';

describe('resolveIncrementalFinalizeSpawn', () => {
  it('spawns node directly with dist/bin.js and shell:false on Windows when running under node', async () => {
    const { resolveIncrementalFinalizeSpawn } = await import('../learn.js');
    const findNodeExecutable = vi.fn();

    const spec = resolveIncrementalFinalizeSpawn({
      platform: 'win32',
      execPath: 'C:\\Program Files\\nodejs\\node.exe',
      entryScript:
        'C:\\Users\\dev\\AppData\\Roaming\\npm\\node_modules\\@rely-ai\\caliber\\dist\\bin.js',
      moduleScript: 'C:\\other\\bin.js',
      existsSync: () => true,
      findNodeExecutable,
    });

    expect(spec).toEqual({
      command: 'C:\\Program Files\\nodejs\\node.exe',
      args: [
        'C:\\Users\\dev\\AppData\\Roaming\\npm\\node_modules\\@rely-ai\\caliber\\dist\\bin.js',
        'learn',
        'finalize',
        '--auto',
        '--incremental',
      ],
      shell: false,
    });
    expect(findNodeExecutable).not.toHaveBeenCalled();
  });

  it('resolves node via findNodeExecutable when running under a non-node runtime such as bun.exe', async () => {
    const { resolveIncrementalFinalizeSpawn } = await import('../learn.js');
    const findNodeExecutable = vi.fn().mockReturnValue('C:\\nvm4w\\nodejs\\node.exe');

    const spec = resolveIncrementalFinalizeSpawn({
      platform: 'win32',
      execPath: 'C:\\Users\\dev\\.bun\\bin\\bun.exe',
      entryScript:
        'C:\\Users\\dev\\.bun\\install\\global\\node_modules\\@rely-ai\\caliber\\dist\\bin.js',
      moduleScript:
        'C:\\Users\\dev\\.bun\\install\\global\\node_modules\\@rely-ai\\caliber\\dist\\bin.js',
      existsSync: () => true,
      findNodeExecutable,
    });

    expect(spec).toEqual({
      command: 'C:\\nvm4w\\nodejs\\node.exe',
      args: [
        'C:\\Users\\dev\\.bun\\install\\global\\node_modules\\@rely-ai\\caliber\\dist\\bin.js',
        'learn',
        'finalize',
        '--auto',
        '--incremental',
      ],
      shell: false,
    });
    expect(findNodeExecutable).toHaveBeenCalledTimes(1);
  });

  it('falls back to moduleScript when entryScript is a non-JS shim', async () => {
    const { resolveIncrementalFinalizeSpawn } = await import('../learn.js');

    const spec = resolveIncrementalFinalizeSpawn({
      platform: 'win32',
      execPath: 'C:\\Users\\dev\\.bun\\bin\\bun.exe',
      entryScript: 'C:\\Users\\dev\\.bun\\bin\\caliber.exe',
      moduleScript:
        'C:\\Users\\dev\\.bun\\install\\global\\node_modules\\@rely-ai\\caliber\\dist\\bin.js',
      existsSync: (p) => p.endsWith('bin.js'),
      findNodeExecutable: () => 'C:\\nodejs\\node.exe',
    });

    expect(spec).toEqual({
      command: 'C:\\nodejs\\node.exe',
      args: [
        'C:\\Users\\dev\\.bun\\install\\global\\node_modules\\@rely-ai\\caliber\\dist\\bin.js',
        'learn',
        'finalize',
        '--auto',
        '--incremental',
      ],
      shell: false,
    });
  });

  it('falls back to direct .exe without shell when JS script or node cannot be resolved on Windows', async () => {
    const { resolveIncrementalFinalizeSpawn } = await import('../learn.js');

    const spec = resolveIncrementalFinalizeSpawn({
      platform: 'win32',
      execPath: 'C:\\Users\\dev\\.bun\\bin\\bun.exe',
      entryScript: 'C:\\Users\\dev\\.bun\\bin\\caliber.exe',
      moduleScript: 'C:\\src\\commands\\learn.ts',
      existsSync: () => false,
      findNodeExecutable: () => null,
      resolveCaliberBin: () => 'C:\\Users\\dev\\.bun\\bin\\caliber.exe',
      isNpx: () => false,
    });

    expect(spec).toEqual({
      command: 'C:\\Users\\dev\\.bun\\bin\\caliber.exe',
      args: ['learn', 'finalize', '--auto', '--incremental'],
      shell: false,
    });
  });

  it('uses shell:true for .cmd and npx.cmd fallbacks on Windows', async () => {
    const { resolveIncrementalFinalizeSpawn } = await import('../learn.js');

    const cmdSpec = resolveIncrementalFinalizeSpawn({
      platform: 'win32',
      execPath: 'C:\\nodejs\\node.exe',
      entryScript: 'C:\\vitest\\vitest.mjs',
      moduleScript: 'C:\\repo\\src\\commands\\learn.ts',
      existsSync: () => false,
      resolveCaliberBin: () => 'C:\\Users\\First Last\\AppData\\Roaming\\npm\\caliber.cmd',
      isNpx: () => false,
    });
    expect(cmdSpec).toEqual({
      command: 'C:\\Users\\First Last\\AppData\\Roaming\\npm\\caliber.cmd',
      args: ['learn', 'finalize', '--auto', '--incremental'],
      shell: true,
    });

    const npxSpec = resolveIncrementalFinalizeSpawn({
      platform: 'win32',
      execPath: 'C:\\nodejs\\node.exe',
      entryScript: 'C:\\vitest\\vitest.mjs',
      moduleScript: 'C:\\repo\\src\\commands\\learn.ts',
      existsSync: () => false,
      resolveCaliberBin: () => 'C:\\Program Files\\nodejs\\npx.cmd --yes @rely-ai/caliber',
      isNpx: () => true,
    });
    expect(npxSpec).toEqual({
      command: 'C:\\Program Files\\nodejs\\npx.cmd',
      args: ['--yes', '@rely-ai/caliber', 'learn', 'finalize', '--auto', '--incremental'],
      shell: true,
    });
  });

  it('spawns resolved caliber directly with shell:false on POSIX', async () => {
    const { resolveIncrementalFinalizeSpawn } = await import('../learn.js');

    const spec = resolveIncrementalFinalizeSpawn({
      platform: 'linux',
      execPath: '/usr/local/bin/node',
      entryScript: '/usr/local/lib/node_modules/@rely-ai/caliber/dist/bin.js',
      moduleScript: '/usr/local/lib/node_modules/@rely-ai/caliber/dist/bin.js',
      existsSync: () => true,
      resolveCaliberBin: () => '/usr/local/bin/caliber',
      isNpx: () => false,
    });

    expect(spec).toEqual({
      command: '/usr/local/bin/caliber',
      args: ['learn', 'finalize', '--auto', '--incremental'],
      shell: false,
    });
  });
});

describe('learnObserveCommand incremental finalize rate limiting', () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    vi.resetModules();
    delete process.env.CALIBER_SUBPROCESS;
    delete process.env.CLAUDECODE;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.resetModules();
    vi.doUnmock('../../learner/stdin.js');
    vi.doUnmock('../../learner/storage.js');
    vi.doUnmock('../../lib/resolve-caliber.js');
    vi.doUnmock('../../constants.js');
    vi.doUnmock('child_process');
    vi.doUnmock('fs');
  });

  async function setupObserveHarness(initialState: LearningState) {
    let state: LearningState = { ...initialState };
    let errorHandler: (() => void) | undefined;

    const childMock = {
      on: vi.fn((event: string, cb: () => void) => {
        if (event === 'error') errorHandler = cb;
        return childMock;
      }),
      unref: vi.fn(),
    };
    const spawnMock = vi.fn().mockReturnValue(childMock);

    vi.doMock('../../learner/stdin.js', () => ({
      readStdin: vi.fn().mockResolvedValue(
        JSON.stringify({
          session_id: 'sess-1',
          tool_name: 'Read',
          tool_input: { file_path: 'src/index.ts' },
          tool_response: { ok: true },
          tool_use_id: 'tool-1',
          cwd: '/repo',
        }),
      ),
    }));

    const writeStateMock = vi.fn((next: LearningState) => {
      state = { ...next };
    });

    vi.doMock('../../learner/storage.js', () => ({
      appendEvent: vi.fn(),
      appendPromptEvent: vi.fn(),
      readAllEvents: vi.fn().mockReturnValue([]),
      readState: vi.fn(() => ({ ...state })),
      writeState: writeStateMock,
      clearSession: vi.fn(),
      resetState: vi.fn(),
      getEventCount: vi.fn(() => state.eventCount),
      acquireFinalizeLock: vi.fn().mockReturnValue(false),
      releaseFinalizeLock: vi.fn(),
    }));

    vi.doMock('../../lib/resolve-caliber.js', () => ({
      resolveCaliber: vi.fn().mockReturnValue('/usr/local/bin/caliber'),
      isNpxResolution: vi.fn().mockReturnValue(false),
      pickExecutable: vi.fn((s: string) => s.split('\n')[0] || ''),
      displayCaliberName: vi.fn().mockReturnValue('caliber'),
    }));

    vi.doMock('../../constants.js', async () => {
      const actual =
        await vi.importActual<typeof import('../../constants.js')>('../../constants.js');
      return {
        ...actual,
        getLearningDir: () => '/tmp/caliber-test-learning',
      };
    });

    vi.doMock('child_process', () => ({
      spawn: spawnMock,
      execSync: vi.fn().mockReturnValue(''),
    }));

    vi.doMock('fs', async () => {
      const actual = await vi.importActual<typeof import('fs')>('fs');
      return {
        ...actual,
        default: {
          ...actual,
          existsSync: vi.fn().mockReturnValue(true),
          mkdirSync: vi.fn(),
          openSync: vi.fn().mockReturnValue(42),
          closeSync: vi.fn(),
        },
        existsSync: vi.fn().mockReturnValue(true),
        mkdirSync: vi.fn(),
        openSync: vi.fn().mockReturnValue(42),
        closeSync: vi.fn(),
      };
    });

    const { learnObserveCommand } = await import('../learn.js');
    return {
      learnObserveCommand,
      spawnMock,
      writeStateMock,
      getState: () => state,
      triggerChildError: () => errorHandler?.(),
    };
  }

  it('does not spawn below threshold, spawns once at 50, and does not respawn on 51..99 even if lastAnalysisEventCount stays 0', async () => {
    const h = await setupObserveHarness({
      sessionId: 'sess-1',
      eventCount: 48,
      lastAnalysisTimestamp: null,
      lastAnalysisEventCount: 0,
      lastSpawnEventCount: 0,
    });

    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(49);
    expect(h.spawnMock).not.toHaveBeenCalled();

    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(50);
    expect(h.getState().lastSpawnEventCount).toBe(50);
    expect(h.getState().lastAnalysisEventCount).toBe(0);
    expect(h.spawnMock).toHaveBeenCalledTimes(1);

    await h.learnObserveCommand({});
    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(52);
    expect(h.spawnMock).toHaveBeenCalledTimes(1);
  });

  it('spawns again once eventCount reaches 50 events past lastSpawnEventCount', async () => {
    const h = await setupObserveHarness({
      sessionId: 'sess-1',
      eventCount: 98,
      lastAnalysisTimestamp: null,
      lastAnalysisEventCount: 0,
      lastSpawnEventCount: 50,
    });

    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(99);
    expect(h.spawnMock).not.toHaveBeenCalled();

    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(100);
    expect(h.getState().lastSpawnEventCount).toBe(100);
    expect(h.spawnMock).toHaveBeenCalledTimes(1);
  });

  it('handles legacy state without lastSpawnEventCount by spawning once and backing off', async () => {
    const h = await setupObserveHarness({
      sessionId: 'sess-1',
      eventCount: 862,
      lastAnalysisTimestamp: null,
      lastAnalysisEventCount: 0,
    });

    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(863);
    expect(h.getState().lastSpawnEventCount).toBe(863);
    expect(h.getState().lastAnalysisEventCount).toBe(0);
    expect(h.spawnMock).toHaveBeenCalledTimes(1);

    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(864);
    expect(h.spawnMock).toHaveBeenCalledTimes(1);
  });

  it('respects the maximum of lastAnalysisEventCount and lastSpawnEventCount', async () => {
    const h = await setupObserveHarness({
      sessionId: 'sess-1',
      eventCount: 103,
      lastAnalysisTimestamp: '2026-01-01T00:00:00.000Z',
      lastAnalysisEventCount: 55,
      lastSpawnEventCount: 50,
    });

    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(104);
    expect(h.spawnMock).not.toHaveBeenCalled();

    await h.learnObserveCommand({});
    expect(h.getState().eventCount).toBe(105);
    expect(h.getState().lastSpawnEventCount).toBe(105);
    expect(h.spawnMock).toHaveBeenCalledTimes(1);
  });

  it('strips CLAUDECODE from child env while preserving other vars and passes windowsHide:true', async () => {
    process.env.CLAUDECODE = '1';
    process.env.CALIBER_TEST_KEEP = 'yes';

    const h = await setupObserveHarness({
      sessionId: 'sess-1',
      eventCount: 49,
      lastAnalysisTimestamp: null,
      lastAnalysisEventCount: 0,
      lastSpawnEventCount: 0,
    });

    await h.learnObserveCommand({});
    expect(h.spawnMock).toHaveBeenCalledTimes(1);

    const spawnOpts = h.spawnMock.mock.calls[0][h.spawnMock.mock.calls[0].length - 1] as {
      detached?: boolean;
      windowsHide?: boolean;
      env?: NodeJS.ProcessEnv;
    };
    expect(spawnOpts.detached).toBe(true);
    expect(spawnOpts.windowsHide).toBe(true);
    expect(spawnOpts.env?.CLAUDECODE).toBeUndefined();
    expect(spawnOpts.env?.CALIBER_SUBPROCESS).toBeUndefined();
    expect(spawnOpts.env?.CALIBER_TEST_KEEP).toBe('yes');
    expect(process.env.CLAUDECODE).toBe('1');

    h.triggerChildError();
    expect(h.getState().lastAnalysisEventCount).toBe(0);
  });
});
