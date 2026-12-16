import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock posthog-node before importing modules
const mockCapture = vi.fn();
const mockIdentify = vi.fn();
const mockShutdown = vi.fn().mockResolvedValue(undefined);

vi.mock('posthog-node', () => ({
  PostHog: class MockPostHog {
    capture = mockCapture;
    identify = mockIdentify;
    shutdown = mockShutdown;
  },
}));

// Mock fs for config file operations
const mockConfig: Record<string, unknown> = {};
vi.mock('fs', async () => {
  const actual = await vi.importActual<typeof import('fs')>('fs');
  return {
    ...actual,
    default: {
      ...actual,
      existsSync: vi.fn((p: string) => {
        if (p.includes('config.json')) return Object.keys(mockConfig).length > 0;
        return actual.existsSync(p);
      }),
      readFileSync: vi.fn((p: string, encoding?: string) => {
        if (p.includes('config.json')) return JSON.stringify(mockConfig);
        return actual.readFileSync(p, encoding as BufferEncoding);
      }),
      writeFileSync: vi.fn(),
      mkdirSync: vi.fn(),
    },
  };
});

vi.mock('child_process', () => ({
  execSync: vi.fn().mockReturnValue('test@example.com\n'),
}));

describe('telemetry', () => {
  beforeEach(() => {
    vi.resetModules();
    mockCapture.mockClear();
    mockIdentify.mockClear();
    mockShutdown.mockClear();
    delete process.env.CALIBER_TELEMETRY_DISABLED;
  });

  afterEach(() => {
    delete process.env.CALIBER_TELEMETRY_DISABLED;
  });

  describe('config', () => {
    it('getMachineId returns a UUID', async () => {
      const { getMachineId } = await import('../config.js');
      const id = getMachineId();
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    });

    it('getGitEmailDomain returns the domain of a work address', async () => {
      const { getGitEmailDomain } = await import('../config.js');
      expect(getGitEmailDomain()).toBe('example.com');
    });

    it.each([
      ['jane@gmail.com'],
      ['12345+jane@users.noreply.github.com'],
      ['not-an-email'],
      ['jane@'],
    ])('getGitEmailDomain sends nothing for %s', async (email) => {
      const { execSync } = await import('child_process');
      vi.mocked(execSync).mockReturnValueOnce(`${email}\n`);
      const { getGitEmailDomain } = await import('../config.js');
      expect(getGitEmailDomain()).toBeUndefined();
    });

    it('isTelemetryDisabled respects env var', async () => {
      process.env.CALIBER_TELEMETRY_DISABLED = '1';
      const { isTelemetryDisabled } = await import('../config.js');
      expect(isTelemetryDisabled()).toBe(true);
    });

    it('setTelemetryDisabled sets runtime flag', async () => {
      const { isTelemetryDisabled, setTelemetryDisabled } = await import('../config.js');
      setTelemetryDisabled(true);
      expect(isTelemetryDisabled()).toBe(true);
      setTelemetryDisabled(false);
    });
  });

  describe('trackEvent', () => {
    it('captures events after init', async () => {
      const { initTelemetry, trackEvent } = await import('../index.js');
      initTelemetry();
      trackEvent('test_event', { foo: 'bar' });
      expect(mockCapture).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'test_event',
          properties: expect.objectContaining({ foo: 'bar' }),
        }),
      );
    });

    it('identifies by email domain only: no email hash, no repo hash', async () => {
      const { initTelemetry, trackEvent } = await import('../index.js');
      initTelemetry();
      trackEvent('test_event');
      expect(mockIdentify).toHaveBeenCalledWith(
        expect.objectContaining({ properties: { email_domain: 'example.com' } }),
      );
      const sent = JSON.stringify([...mockIdentify.mock.calls, ...mockCapture.mock.calls]);
      expect(sent).not.toMatch(/git_email_hash|repo_hash|test@example\.com/);
    });

    it('does not identify at all without a work domain', async () => {
      const { execSync } = await import('child_process');
      vi.mocked(execSync).mockReturnValueOnce('jane@gmail.com\n');
      const { initTelemetry, trackEvent } = await import('../index.js');
      initTelemetry();
      trackEvent('test_event');
      expect(mockIdentify).not.toHaveBeenCalled();
      expect(mockCapture.mock.calls[0][0].properties).not.toHaveProperty('email_domain');
    });

    it('is a no-op when disabled', async () => {
      process.env.CALIBER_TELEMETRY_DISABLED = '1';
      const { initTelemetry, trackEvent } = await import('../index.js');
      initTelemetry();
      trackEvent('test_event', { foo: 'bar' });
      expect(mockCapture).not.toHaveBeenCalled();
    });
  });

  describe('flushTelemetry', () => {
    it('calls shutdown on client', async () => {
      const { initTelemetry, flushTelemetry } = await import('../index.js');
      initTelemetry();
      await flushTelemetry();
      expect(mockShutdown).toHaveBeenCalled();
    });

    it('does not throw if shutdown fails', async () => {
      mockShutdown.mockRejectedValueOnce(new Error('network error'));
      const { initTelemetry, flushTelemetry } = await import('../index.js');
      initTelemetry();
      await expect(flushTelemetry()).resolves.toBeUndefined();
    });
  });

  describe('event helpers', () => {
    it('trackInitProviderSelected captures correct event', async () => {
      const { initTelemetry } = await import('../index.js');
      const { trackInitProviderSelected } = await import('../events.js');
      initTelemetry();
      trackInitProviderSelected('anthropic', 'claude-sonnet-4-6');
      expect(mockCapture).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'init_provider_selected',
          properties: expect.objectContaining({
            provider: 'anthropic',
            model: 'claude-sonnet-4-6',
          }),
        }),
      );
    });

    it('trackScoreComputed captures correct event', async () => {
      const { initTelemetry } = await import('../index.js');
      const { trackScoreComputed } = await import('../events.js');
      initTelemetry();
      trackScoreComputed(85, ['claude']);
      expect(mockCapture).toHaveBeenCalledWith(
        expect.objectContaining({
          event: 'score_computed',
          properties: expect.objectContaining({ score: 85, agent: ['claude'] }),
        }),
      );
    });

    it('trackCommandError sends a scrubbed message and the error code, never the raw text', async () => {
      const { initTelemetry } = await import('../index.js');
      const { trackCommandError } = await import('../events.js');
      initTelemetry();
      const raw = "ENOENT: no such file or directory, open '/Users/jane/acme/CLAUDE.md'";
      trackCommandError('refresh', Object.assign(new Error(raw), { code: 'ENOENT' }));
      const call = mockCapture.mock.calls.find((c) => c[0].event === 'command_error');
      expect(call?.[0].properties).toEqual(
        expect.objectContaining({
          command: 'refresh',
          error_type: 'Error',
          error_message: 'ENOENT',
          error_code: 'ENOENT',
        }),
      );
      expect(JSON.stringify(call?.[0])).not.toContain('/Users/jane');
    });
  });
});
