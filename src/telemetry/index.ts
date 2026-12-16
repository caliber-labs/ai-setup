import { PostHog } from 'posthog-node';
import chalk from 'chalk';
import {
  getMachineId,
  getGitEmailDomain,
  isTelemetryDisabled,
  wasNoticeShown,
  markNoticeShown,
} from './config.js';

const POSTHOG_KEY = 'phc_XXrV0pSX4s2QVxVoOaeuyXDvtlRwPAjovt1ttMGVMPp';

let client: PostHog | null = null;
let distinctId: string | null = null;
let superProperties: Record<string, unknown> = {};

export function initTelemetry(): void {
  if (isTelemetryDisabled()) return;

  const machineId = getMachineId();
  distinctId = machineId;

  client = new PostHog(POSTHOG_KEY, {
    host: 'https://us.i.posthog.com',
    flushAt: 20,
    flushInterval: 10000,
  });

  // Show first-run notice
  if (!wasNoticeShown()) {
    console.log(
      chalk.dim(
        '  Caliber sends usage analytics (commands run, and your git email domain for work addresses).',
      ) +
        '\n' +
        chalk.dim('  Disable with --no-traces or CALIBER_TELEMETRY_DISABLED=1\n'),
    );
    markNoticeShown();
  }

  const emailDomain = getGitEmailDomain();
  superProperties = emailDomain ? { email_domain: emailDomain } : {};
  if (emailDomain) {
    client.identify({ distinctId: machineId, properties: { email_domain: emailDomain } });
  }
}

export function trackEvent(name: string, properties?: Record<string, unknown>): void {
  if (!client || !distinctId || isTelemetryDisabled()) return;
  client.capture({
    distinctId,
    event: name,
    properties: { ...superProperties, ...properties },
  });
}

let flushPromise: Promise<void> | null = null;

export async function flushTelemetry(): Promise<void> {
  if (!client) return;
  if (flushPromise) return flushPromise;
  const c = client;
  client = null;
  flushPromise = c.shutdown().catch(() => {});
  return flushPromise;
}
