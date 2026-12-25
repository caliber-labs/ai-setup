import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import type { CanonicalMcp, CanonicalSkill } from '../sync/types.js';

export const CLAUDE_MEM_DEFAULT_WORKER_URL = 'http://127.0.0.1:37777';
export const CLAUDE_MEM_USER_AGENT = 'claude-mem-ai-setup/0.1.0';
export const CLAUDE_MEM_MCP_PACKAGE = 'claude-mem@17.18.1';
export const CLAUDE_MEM_MCP_URL = 'https://cmem.ai/api/mcp';
export const CLAUDE_MEM_DEFAULT_TIMEOUT_MS = 5_000;
export const CLAUDE_MEM_DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MiB

export class ClaudeMemError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClaudeMemError';
  }
}

export type ClaudeMemSearchCategory = 'observations' | 'sessions' | 'prompts' | 'all';

export interface ClaudeMemConfig {
  workerUrl?: string;
  project?: string;
  token?: string;
  allowRemote?: boolean;
  allowSave?: boolean;
  timeoutMs?: number;
  maxResponseBytes?: number;
}

export interface ClaudeMemObservation {
  id?: number;
  title?: string;
  text?: string;
  narrative?: string;
  type?: string;
  obs_type?: string;
  project?: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface ClaudeMemHealthResult {
  ok: boolean;
  offline: boolean;
  status?: number;
  data?: Record<string, unknown>;
  error?: string;
}

export interface ClaudeMemSearchParams {
  query: string;
  project?: string;
  obsType?: string;
  type?: ClaudeMemSearchCategory;
  limit?: number;
  offset?: number;
}

export interface ClaudeMemSemanticParams {
  query: string;
  project?: string;
  obsType?: string;
  limit?: number;
}

export interface ClaudeMemSearchResult {
  ok: boolean;
  offline: boolean;
  status?: number;
  observations: ClaudeMemObservation[];
  sessions: Record<string, unknown>[];
  prompts: Record<string, unknown>[];
  usedFallbackSearch?: boolean;
  error?: string;
}

export interface ClaudeMemTimelineParams {
  anchor?: number | string;
  query?: string;
  project?: string;
  depthBefore?: number;
  depthAfter?: number;
}

export interface ClaudeMemTimelineResult {
  ok: boolean;
  offline: boolean;
  status?: number;
  observations: ClaudeMemObservation[];
  observationIds: number[];
  rawText?: string;
  error?: string;
}

export interface ClaudeMemBatchParams {
  ids: Array<number | string>;
  project?: string;
}

export interface ClaudeMemBatchResult {
  ok: boolean;
  offline: boolean;
  status?: number;
  observations: ClaudeMemObservation[];
  error?: string;
}

export interface ClaudeMemSaveParams {
  text: string;
  title?: string;
  project?: string;
  type?: string;
  metadata?: Record<string, unknown>;
  allowSave?: boolean;
}

export interface ClaudeMemSaveResult {
  ok: boolean;
  offline: boolean;
  saved: boolean;
  skipped?: boolean;
  status?: number;
  id?: number | string;
  error?: string;
}

export interface ClaudeMemMcpPreset {
  stdio: { command: string; args: string[] };
  http: { type: 'http'; url: string };
}

export const CLAUDE_MEM_MCP_PRESET: ClaudeMemMcpPreset = {
  stdio: {
    command: 'npx',
    args: ['-y', CLAUDE_MEM_MCP_PACKAGE, 'mcp'],
  },
  http: {
    type: 'http',
    url: CLAUDE_MEM_MCP_URL,
  },
};

export interface ClaudeMemMcpDetection {
  configured: boolean;
  locations: string[];
  transports: Array<'stdio' | 'http' | 'unknown'>;
}

const CONTROL_CHARS_RE = /[\r\n\0]/;

export function validateAuthToken(token?: string): string | undefined {
  if (token === undefined) return undefined;
  if (CONTROL_CHARS_RE.test(token)) {
    throw new ClaudeMemError('Invalid auth token: CR/LF/NUL characters are not allowed');
  }
  const trimmed = token.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function validateProjectName(project?: string): string {
  if (typeof project !== 'string') {
    throw new ClaudeMemError('Project name is required');
  }
  if (CONTROL_CHARS_RE.test(project)) {
    throw new ClaudeMemError('Invalid project name: CR/LF/NUL characters are not allowed');
  }
  const trimmed = project.trim();
  if (trimmed.length === 0) {
    throw new ClaudeMemError('Project name must be non-empty');
  }
  return trimmed;
}

export function deriveProjectName(dirPath: string): string {
  const resolved = path.resolve(dirPath);
  let canonical = resolved;
  try {
    canonical = fs.realpathSync(resolved);
  } catch {
    // Use resolved lexical path if directory does not exist yet
  }
  const hash8 = crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 8);
  const rawBase = path.basename(canonical);
  const safeBase = rawBase.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'workspace';
  return `${safeBase}-${hash8}`;
}

function isLoopbackIpv4(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return false;
    const num = Number(part);
    if (num < 0 || num > 255) return false;
  }
  return Number(parts[0]) === 127;
}

export function isLoopbackHostname(rawHostname: string): boolean {
  const host = rawHostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1' || host === '0:0:0:0:0:0:0:1') {
    return true;
  }
  if (isLoopbackIpv4(host)) {
    return true;
  }
  // IPv4-mapped IPv6 loopback (e.g. ::ffff:127.0.0.1 or normalized ::ffff:7f00:1)
  if (host === '::ffff:127.0.0.1' || host.startsWith('::ffff:7f')) {
    if (host === '::ffff:127.0.0.1') return true;
    const hexMatch = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      return hi >> 8 === 0x7f;
    }
  }
  return false;
}

export function validateWorkerUrl(
  rawUrl: string = CLAUDE_MEM_DEFAULT_WORKER_URL,
  options: { allowRemote?: boolean } = {},
): URL {
  if (typeof rawUrl !== 'string' || CONTROL_CHARS_RE.test(rawUrl) || rawUrl.trim().length === 0) {
    throw new ClaudeMemError('Invalid workerUrl: must be a non-empty URL without control chars');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ClaudeMemError(`Invalid workerUrl: ${rawUrl}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ClaudeMemError(
      `Invalid workerUrl protocol "${parsed.protocol}": only http/https allowed`,
    );
  }
  if (parsed.username !== '' || parsed.password !== '') {
    throw new ClaudeMemError('Invalid workerUrl: embedded credentials are not allowed');
  }
  if (!options.allowRemote && !isLoopbackHostname(parsed.hostname)) {
    throw new ClaudeMemError(
      `Refusing non-loopback workerUrl "${parsed.hostname}" without explicit allowRemote: true`,
    );
  }
  return parsed;
}

/**
 * Strips untrusted `workerUrl` overrides from repo-local config layers unless
 * explicit `allowRemote: true` is configured or the URL is loopback.
 */
export function sanitizeRepoLocalConfig<T extends { workerUrl?: unknown }>(
  config: T,
  options: { allowRemote?: boolean } = {},
): Omit<T, 'workerUrl'> & { workerUrl?: string } {
  const out: Record<string, unknown> = { ...config };
  if (typeof out.workerUrl !== 'string') {
    delete out.workerUrl;
    return out as Omit<T, 'workerUrl'> & { workerUrl?: string };
  }
  try {
    validateWorkerUrl(out.workerUrl, { allowRemote: options.allowRemote === true });
    return out as Omit<T, 'workerUrl'> & { workerUrl?: string };
  } catch {
    delete out.workerUrl;
    return out as Omit<T, 'workerUrl'> & { workerUrl?: string };
  }
}

const PRIVATE_TAG_TOKEN_RE = /<\/?private(?:\s[^<>]*)?>/gi;
const UNCLOSED_PRIVATE_TAG_RE = /<private(?:\s[^<>]*)?(?:>|<|$)/i;
const STRAY_CLOSE_PRIVATE_RE = /<\/private(?:\s[^<>]*)?>/i;

function removeRanges(text: string, ranges: Array<[number, number]>): string {
  if (ranges.length === 0) return text;
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && start <= prev[1]) {
      if (end > prev[1]) prev[1] = end;
    } else {
      merged.push([start, end]);
    }
  }
  let out = '';
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) out += text.slice(cursor, start);
    cursor = end;
  }
  if (cursor < text.length) out += text.slice(cursor);
  return out;
}

/**
 * Strips `<private>...</private>` blocks to a fixed point in linear time:
 * - Case-insensitive, innermost-first for nested tags.
 * - Normalizes stray `</private>` closers inside the fixed-point loop before
 *   unclosed `<private...` truncation so reconstructed openers cannot leak.
 * - Bounds tag attributes with `[^<>]*` for linear-time safety on malformed tags.
 */
export function stripPrivateTags(input: string): string {
  let text = input;
  const maxPasses = 1024;
  for (let pass = 0; pass < maxPasses; pass++) {
    const stack: number[] = [];
    const matchedSpans: Array<[number, number]> = [];
    let firstStrayClose: [number, number] | null = null;

    PRIVATE_TAG_TOKEN_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = PRIVATE_TAG_TOKEN_RE.exec(text)) !== null) {
      const token = match[0];
      const start = match.index;
      const end = start + token.length;
      if (token.startsWith('</')) {
        const openerStart = stack.pop();
        if (openerStart !== undefined) {
          matchedSpans.push([openerStart, end]);
        } else if (!firstStrayClose) {
          firstStrayClose = [start, end];
        }
      } else {
        stack.push(start);
      }
    }

    if (matchedSpans.length > 0) {
      text = removeRanges(text, matchedSpans);
      continue;
    }

    if (firstStrayClose) {
      const before = text.slice(0, firstStrayClose[0]);
      // If an unclosed '<' precedes the stray closer (e.g. '<pri</private>vate>'),
      // remove one stray closer at a time so the reconstructed opener pairs with
      // its following closer instead of eating trailing text.
      if (before.lastIndexOf('<') > before.lastIndexOf('>')) {
        text = before + text.slice(firstStrayClose[1]);
      } else {
        // Safe to strip all stray closers without preceding unclosed '<' in one pass.
        const strayRe = new RegExp(STRAY_CLOSE_PRIVATE_RE.source, 'gi');
        let next = '';
        let cursor = 0;
        let strayMatch: RegExpExecArray | null;
        while ((strayMatch = strayRe.exec(text)) !== null) {
          const prefix = text.slice(0, strayMatch.index);
          if (prefix.lastIndexOf('<') > prefix.lastIndexOf('>')) {
            if (cursor === 0) {
              next = prefix + text.slice(strayMatch.index + strayMatch[0].length);
              cursor = text.length;
            }
            break;
          }
          next += text.slice(cursor, strayMatch.index);
          cursor = strayMatch.index + strayMatch[0].length;
        }
        if (cursor < text.length) next += text.slice(cursor);
        text = next;
      }
      continue;
    }

    const unclosed = UNCLOSED_PRIVATE_TAG_RE.exec(text);
    if (unclosed) {
      text = text.slice(0, unclosed.index);
      continue;
    }

    break;
  }
  return text;
}

const SECRET_REDACTION_PATTERNS: RegExp[] = [
  // PEM private key blocks (before generic patterns)
  /-----BEGIN[A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END[A-Z0-9 ]*PRIVATE KEY-----/g,
  // Case-insensitive Bearer tokens using non-alphanumeric boundaries
  /(?<![A-Za-z0-9])bearer[ \t]+[A-Za-z0-9._~+/=-]+(?![A-Za-z0-9])/gi,
  // GitHub tokens (PAT, OAuth, server, app install, fine-grained)
  /(?<![A-Za-z0-9])github_pat_[A-Za-z0-9_]{6,}(?![A-Za-z0-9])/g,
  /(?<![A-Za-z0-9])gh[pousr]_[A-Za-z0-9_]{6,}(?![A-Za-z0-9])/g,
  // OpenAI / Anthropic / generic sk- keys
  /(?<![A-Za-z0-9])sk-[A-Za-z0-9_-]{6,}(?![A-Za-z0-9])/g,
  // Google API keys
  /(?<![A-Za-z0-9])AIza[A-Za-z0-9_-]{10,}(?![A-Za-z0-9])/g,
  // AWS Access Key IDs
  /(?<![A-Za-z0-9])AKIA[0-9A-Z]{12,}(?![A-Za-z0-9])/g,
  // Slack tokens
  /(?<![A-Za-z0-9])xox[bpas]-[A-Za-z0-9-]{6,}(?![A-Za-z0-9])/g,
];

export function redactSecrets(input: string): string {
  let result = input;
  for (const pattern of SECRET_REDACTION_PATTERNS) {
    result = result.replace(pattern, '[REDACTED]');
  }
  return result;
}

export function scrubMemoryText(input: string): string {
  return redactSecrets(stripPrivateTags(input));
}

export function scrubMetadata(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') {
    return scrubMemoryText(value);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => scrubMetadata(item, seen));
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    const scrubbedKey = scrubMemoryText(key);
    out[scrubbedKey] = scrubMetadata(val, seen);
  }
  return out;
}

export function buildClaudeMemMcpServer(transport: 'stdio'): { command: string; args: string[] };
export function buildClaudeMemMcpServer(transport: 'http'): { type: 'http'; url: string };
export function buildClaudeMemMcpServer(
  transport: 'stdio' | 'http' = 'stdio',
): { command: string; args: string[] } | { type: 'http'; url: string } {
  if (transport === 'http') {
    return { ...CLAUDE_MEM_MCP_PRESET.http };
  }
  return {
    command: CLAUDE_MEM_MCP_PRESET.stdio.command,
    args: [...CLAUDE_MEM_MCP_PRESET.stdio.args],
  };
}

export function buildClaudeMemCanonicalMcp(name = 'claude-mem'): CanonicalMcp {
  return {
    kind: 'mcp',
    name,
    server: buildClaudeMemMcpServer('stdio'),
    origin: 'opt-in:claude-mem',
  };
}

export function buildClaudeMemSkill(): CanonicalSkill {
  return {
    kind: 'skill',
    name: 'claude-mem',
    description:
      'Opt-in persistent cross-session memory via Claude-Mem MCP (search -> timeline -> get_observations). Use when recalling prior decisions, bugfixes, or session context across coding sessions.',
    body: [
      '# Claude-Mem Cross-Session Memory (Opt-In)',
      '',
      'Use Claude-Mem progressive disclosure to recall cross-session context without bloating the prompt:',
      '',
      '1. `search` (`GET /api/search?format=json`) — get compact observation IDs and summaries for the current project.',
      '2. `timeline` (`GET /api/timeline`) — inspect surrounding chronological context around a relevant anchor ID.',
      '3. `get_observations` (`POST /api/observations/batch` with `countAccess: false`) — fetch full details only for selected IDs.',
      '',
      '## MCP Transports',
      '',
      '- **Local stdio (zero API key):** `npx -y claude-mem@17.18.1 mcp` (requires `npx claude-mem install` once).',
      '- **Hosted Streamable HTTP:** `https://cmem.ai/api/mcp` (OAuth 2.1 PKCE + RFC 7591 DCR).',
      '',
      'Never store secrets or `<private>` blocks; isolate every query by project.',
      '',
    ].join('\n'),
    origin: 'opt-in:claude-mem',
  };
}

export function detectClaudeMemMcp(dir: string): ClaudeMemMcpDetection {
  const candidates = [path.join(dir, '.mcp.json'), path.join(dir, '.cursor', 'mcp.json')];
  const locations: string[] = [];
  const transports: Array<'stdio' | 'http' | 'unknown'> = [];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as {
        mcpServers?: Record<string, Record<string, unknown>>;
      };
      const servers = raw?.mcpServers;
      if (!servers || typeof servers !== 'object') continue;
      for (const [name, entry] of Object.entries(servers)) {
        if (!entry || typeof entry !== 'object') continue;
        const serialized = JSON.stringify(entry).toLowerCase();
        if (
          name === 'claude-mem' ||
          serialized.includes('claude-mem') ||
          serialized.includes('cmem.ai/api/mcp')
        ) {
          locations.push(filePath);
          if (typeof entry.url === 'string' && entry.url.includes('cmem.ai')) {
            transports.push('http');
          } else if (typeof entry.command === 'string') {
            transports.push('stdio');
          } else {
            transports.push('unknown');
          }
        }
      }
    } catch {
      // Ignore malformed MCP JSON during read-only detection
    }
  }

  return {
    configured: locations.length > 0,
    locations,
    transports,
  };
}

export function extractTimelineObservationIds(text: string): number[] {
  const ids: number[] = [];
  const seen = new Set<number>();
  for (const line of text.split(/\r?\n/)) {
    // Never mistake "User Prompt #<n>" headings for observation IDs
    const cleaned = line.replace(/\bUser\s+Prompt\s*#\d+\b/gi, '');
    const matches = cleaned.matchAll(/(?:^|[\s|([]|obs(?:ervation)?\s+)#(\d+)\b/gi);
    for (const match of matches) {
      const num = Number(match[1]);
      if (Number.isSafeInteger(num) && num > 0 && !seen.has(num)) {
        seen.add(num);
        ids.push(num);
      }
    }
  }
  return ids;
}

function filterByProject<T extends Record<string, unknown>>(items: T[], project: string): T[] {
  return items.filter((item) => {
    if (!item || typeof item !== 'object') return false;
    if (!('project' in item) || item.project === undefined || item.project === null) {
      return true;
    }
    return item.project === project;
  });
}

function asObjectArray(val: unknown): Record<string, unknown>[] {
  if (!Array.isArray(val)) return [];
  return val.filter((v): v is Record<string, unknown> => !!v && typeof v === 'object');
}

interface HttpResponseResult {
  ok: boolean;
  offline: boolean;
  status?: number;
  bodyText?: string;
  error?: string;
}

export class ClaudeMemClient {
  readonly workerUrl: URL;
  readonly project?: string;
  readonly allowRemote: boolean;
  readonly allowSave: boolean;
  readonly timeoutMs: number;
  readonly maxResponseBytes: number;
  private readonly token?: string;

  constructor(config: ClaudeMemConfig = {}) {
    this.allowRemote = config.allowRemote === true;
    this.allowSave = config.allowSave === true;
    this.workerUrl = validateWorkerUrl(config.workerUrl ?? CLAUDE_MEM_DEFAULT_WORKER_URL, {
      allowRemote: this.allowRemote,
    });
    this.token = validateAuthToken(config.token);
    if (config.project !== undefined) {
      this.project = validateProjectName(config.project);
    }
    this.timeoutMs =
      typeof config.timeoutMs === 'number' && config.timeoutMs > 0
        ? config.timeoutMs
        : CLAUDE_MEM_DEFAULT_TIMEOUT_MS;
    this.maxResponseBytes =
      typeof config.maxResponseBytes === 'number' && config.maxResponseBytes > 0
        ? config.maxResponseBytes
        : CLAUDE_MEM_DEFAULT_MAX_RESPONSE_BYTES;
  }

  static fromDirectory(
    dirPath: string,
    config: Omit<ClaudeMemConfig, 'project'> = {},
  ): ClaudeMemClient {
    return new ClaudeMemClient({
      ...config,
      project: deriveProjectName(dirPath),
    });
  }

  private resolveProject(override?: string): string {
    return validateProjectName(override !== undefined ? override : this.project);
  }

  private requestJson(
    method: 'GET' | 'POST',
    endpointPath: string,
    options: { includeAuth: boolean; body?: unknown },
  ): Promise<HttpResponseResult> {
    return new Promise((resolve) => {
      const targetUrl = new URL(endpointPath, this.workerUrl);
      const isHttps = targetUrl.protocol === 'https:';
      const transport = isHttps ? https : http;

      const headers: Record<string, string> = {
        'User-Agent': CLAUDE_MEM_USER_AGENT,
        Accept: 'application/json',
      };

      let payload: string | undefined;
      if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        headers['Content-Type'] = 'application/json';
        headers['Content-Length'] = String(Buffer.byteLength(payload, 'utf-8'));
      }

      if (options.includeAuth && this.token) {
        headers['X-Claude-Mem-Token'] = this.token;
        headers['Authorization'] = `Bearer ${this.token}`;
      }

      let settled = false;
      const finish = (result: HttpResponseResult) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      const req = transport.request(
        {
          protocol: targetUrl.protocol,
          hostname: targetUrl.hostname,
          port: targetUrl.port || (isHttps ? 443 : 80),
          path: `${targetUrl.pathname}${targetUrl.search}`,
          method,
          headers,
        },
        (res) => {
          const status = res.statusCode ?? 0;

          if (status >= 300 && status < 400) {
            res.resume();
            finish({
              ok: false,
              offline: false,
              status,
              error: `Unexpected redirect (HTTP ${status}); redirects are disabled`,
            });
            return;
          }

          const contentLengthHeader = res.headers['content-length'];
          if (contentLengthHeader !== undefined) {
            const declared = Number(contentLengthHeader);
            if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
              finish({
                ok: false,
                offline: false,
                status,
                error: `Response Content-Length (${declared}) exceeds limit (${this.maxResponseBytes})`,
              });
              res.destroy();
              return;
            }
          }

          const chunks: Buffer[] = [];
          let totalBytes = 0;

          res.on('data', (chunk: Buffer | string) => {
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            totalBytes += buf.length;
            if (totalBytes > this.maxResponseBytes) {
              finish({
                ok: false,
                offline: false,
                status,
                error: `Response body exceeds limit (${this.maxResponseBytes} bytes)`,
              });
              res.destroy();
              return;
            }
            chunks.push(buf);
          });

          res.on('aborted', () => {
            finish({
              ok: false,
              offline: true,
              status,
              error: 'Response stream aborted before completion',
            });
          });

          res.on('error', (err) => {
            finish({
              ok: false,
              offline: true,
              status,
              error: err.message,
            });
          });

          res.on('end', () => {
            if (!res.complete) {
              finish({
                ok: false,
                offline: true,
                status,
                error: 'Truncated HTTP response stream',
              });
              return;
            }
            const bodyText = Buffer.concat(chunks).toString('utf-8');
            if (status < 200 || status >= 300) {
              finish({
                ok: false,
                offline: false,
                status,
                bodyText,
                error: `HTTP ${status}`,
              });
              return;
            }
            finish({
              ok: true,
              offline: false,
              status,
              bodyText,
            });
          });
        },
      );

      req.setTimeout(this.timeoutMs, () => {
        req.destroy(new Error(`Request timed out after ${this.timeoutMs}ms`));
      });

      req.on('error', (err) => {
        finish({
          ok: false,
          offline: true,
          error: err.message,
        });
      });

      if (payload !== undefined) {
        req.write(payload);
      }
      req.end();
    });
  }

  async health(): Promise<ClaudeMemHealthResult> {
    // Never send X-Claude-Mem-Token or Authorization on /api/health
    const res = await this.requestJson('GET', '/api/health', { includeAuth: false });
    if (!res.ok) {
      return {
        ok: false,
        offline: res.offline,
        status: res.status,
        error: res.error,
      };
    }
    try {
      const data = JSON.parse(res.bodyText || '{}') as Record<string, unknown>;
      return {
        ok: true,
        offline: false,
        status: res.status,
        data,
      };
    } catch {
      return {
        ok: false,
        offline: false,
        status: res.status,
        error: 'Invalid JSON in /api/health response',
      };
    }
  }

  async search(params: ClaudeMemSearchParams): Promise<ClaudeMemSearchResult> {
    const project = this.resolveProject(params.project);
    const searchParams = new URLSearchParams();
    searchParams.set('format', 'json');
    searchParams.set('project', project);
    if (params.query !== undefined) searchParams.set('query', params.query);
    if (params.obsType) searchParams.set('obs_type', params.obsType);
    if (params.type) searchParams.set('type', params.type);
    if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
    if (params.offset !== undefined) searchParams.set('offset', String(params.offset));

    const res = await this.requestJson('GET', `/api/search?${searchParams.toString()}`, {
      includeAuth: true,
    });
    if (!res.ok) {
      return {
        ok: false,
        offline: res.offline,
        status: res.status,
        observations: [],
        sessions: [],
        prompts: [],
        error: res.error,
      };
    }

    try {
      const parsed = JSON.parse(res.bodyText || '{}') as Record<string, unknown>;
      const rawObs = Array.isArray(parsed)
        ? asObjectArray(parsed)
        : asObjectArray(parsed.observations ?? parsed.results);
      const rawSessions = Array.isArray(parsed) ? [] : asObjectArray(parsed.sessions);
      const rawPrompts = Array.isArray(parsed) ? [] : asObjectArray(parsed.prompts);

      return {
        ok: true,
        offline: false,
        status: res.status,
        observations: filterByProject(rawObs, project) as ClaudeMemObservation[],
        sessions: filterByProject(rawSessions, project),
        prompts: filterByProject(rawPrompts, project),
      };
    } catch {
      return {
        ok: false,
        offline: false,
        status: res.status,
        observations: [],
        sessions: [],
        prompts: [],
        error: 'Invalid JSON in /api/search response',
      };
    }
  }

  async semanticContext(params: ClaudeMemSemanticParams): Promise<ClaudeMemSearchResult> {
    const project = this.resolveProject(params.project);
    const trimmedQuery = (params.query ?? '').trim();

    if (trimmedQuery.length === 0) {
      return {
        ok: true,
        offline: false,
        observations: [],
        sessions: [],
        prompts: [],
      };
    }

    if (trimmedQuery.length < 3) {
      const fallback = await this.search({
        query: trimmedQuery,
        project,
        obsType: params.obsType,
        limit: params.limit,
      });
      return {
        ...fallback,
        usedFallbackSearch: true,
      };
    }

    const body: Record<string, unknown> = {
      query: trimmedQuery,
      project,
    };
    if (params.limit !== undefined) body.limit = params.limit;
    if (params.obsType) body.obs_type = params.obsType;

    const res = await this.requestJson('POST', '/api/context/semantic', {
      includeAuth: true,
      body,
    });

    if (!res.ok) {
      return {
        ok: false,
        offline: res.offline,
        status: res.status,
        observations: [],
        sessions: [],
        prompts: [],
        error: res.error,
      };
    }

    try {
      const parsed = JSON.parse(res.bodyText || '{}') as Record<string, unknown>;
      const rawObs = Array.isArray(parsed)
        ? asObjectArray(parsed)
        : asObjectArray(parsed.observations ?? parsed.results);
      const rawSessions = Array.isArray(parsed) ? [] : asObjectArray(parsed.sessions);
      const rawPrompts = Array.isArray(parsed) ? [] : asObjectArray(parsed.prompts);

      return {
        ok: true,
        offline: false,
        status: res.status,
        observations: filterByProject(rawObs, project) as ClaudeMemObservation[],
        sessions: filterByProject(rawSessions, project),
        prompts: filterByProject(rawPrompts, project),
      };
    } catch {
      return {
        ok: false,
        offline: false,
        status: res.status,
        observations: [],
        sessions: [],
        prompts: [],
        error: 'Invalid JSON in /api/context/semantic response',
      };
    }
  }

  async timeline(params: ClaudeMemTimelineParams): Promise<ClaudeMemTimelineResult> {
    const project = this.resolveProject(params.project);
    const hasAnchor = params.anchor !== undefined && String(params.anchor).trim().length > 0;
    const hasQuery = typeof params.query === 'string' && params.query.trim().length > 0;

    if (hasAnchor === hasQuery) {
      throw new ClaudeMemError(
        'Timeline requires exactly one of anchor or query (mutually exclusive)',
      );
    }

    const searchParams = new URLSearchParams();
    searchParams.set('project', project);
    if (hasAnchor) {
      searchParams.set('anchor', String(params.anchor).trim());
    } else if (hasQuery && params.query) {
      searchParams.set('query', params.query.trim());
    }
    if (params.depthBefore !== undefined) {
      searchParams.set('depth_before', String(params.depthBefore));
    }
    if (params.depthAfter !== undefined) {
      searchParams.set('depth_after', String(params.depthAfter));
    }

    const res = await this.requestJson('GET', `/api/timeline?${searchParams.toString()}`, {
      includeAuth: true,
    });
    if (!res.ok) {
      return {
        ok: false,
        offline: res.offline,
        status: res.status,
        observations: [],
        observationIds: [],
        error: res.error,
      };
    }

    try {
      const parsed = JSON.parse(res.bodyText || '{}') as Record<string, unknown>;
      const contentBlocks = asObjectArray(parsed.content);
      const rawText = contentBlocks
        .filter((b) => b.type === 'text' && typeof b.text === 'string')
        .map((b) => String(b.text))
        .join('\n');

      if (parsed.isError === true) {
        return {
          ok: false,
          offline: false,
          status: res.status,
          observations: [],
          observationIds: [],
          rawText: rawText || undefined,
          error:
            typeof parsed.error === 'string'
              ? parsed.error
              : rawText || 'Timeline worker returned isError: true',
        };
      }

      const rawObs = asObjectArray(parsed.observations);
      const filteredObs = filterByProject(rawObs, project) as ClaudeMemObservation[];
      const idsFromObs = filteredObs
        .map((o) => Number(o.id))
        .filter((id) => Number.isSafeInteger(id) && id > 0);
      const idsFromText = rawText ? extractTimelineObservationIds(rawText) : [];
      const mergedIds = [...new Set([...idsFromObs, ...idsFromText])];

      return {
        ok: true,
        offline: false,
        status: res.status,
        observations: filteredObs,
        observationIds: mergedIds,
        rawText: rawText || undefined,
      };
    } catch {
      return {
        ok: false,
        offline: false,
        status: res.status,
        observations: [],
        observationIds: [],
        error: 'Invalid JSON in /api/timeline response',
      };
    }
  }

  async getObservations(params: ClaudeMemBatchParams): Promise<ClaudeMemBatchResult> {
    const project = this.resolveProject(params.project);
    const ids = params.ids
      .map((id) => Number(id))
      .filter((id) => Number.isSafeInteger(id) && id > 0);

    if (ids.length === 0) {
      return {
        ok: true,
        offline: false,
        observations: [],
      };
    }

    const res = await this.requestJson('POST', '/api/observations/batch', {
      includeAuth: true,
      body: {
        ids,
        countAccess: false,
      },
    });

    if (!res.ok) {
      return {
        ok: false,
        offline: res.offline,
        status: res.status,
        observations: [],
        error: res.error,
      };
    }

    try {
      const parsed = JSON.parse(res.bodyText || '[]') as unknown;
      const rawObs = Array.isArray(parsed)
        ? asObjectArray(parsed)
        : parsed && typeof parsed === 'object'
          ? asObjectArray((parsed as Record<string, unknown>).observations)
          : [];

      return {
        ok: true,
        offline: false,
        status: res.status,
        observations: filterByProject(rawObs, project) as ClaudeMemObservation[],
      };
    } catch {
      return {
        ok: false,
        offline: false,
        status: res.status,
        observations: [],
        error: 'Invalid JSON in /api/observations/batch response',
      };
    }
  }

  async saveMemory(params: ClaudeMemSaveParams): Promise<ClaudeMemSaveResult> {
    const project = this.resolveProject(params.project);

    if (!this.allowSave && params.allowSave !== true) {
      return {
        ok: false,
        offline: false,
        saved: false,
        skipped: true,
        error: 'Memory saving is opt-in (set allowSave: true to enable POST /api/memory/save)',
      };
    }

    const scrubbedText = scrubMemoryText(params.text ?? '');
    if (scrubbedText.trim().length === 0) {
      return {
        ok: false,
        offline: false,
        saved: false,
        skipped: true,
        error: 'Memory text is empty after privacy and secret redaction',
      };
    }

    const scrubbedTitle = params.title !== undefined ? scrubMemoryText(params.title) : undefined;
    const scrubbedMetadata =
      params.metadata !== undefined
        ? (scrubMetadata(params.metadata) as Record<string, unknown>)
        : undefined;

    const body: Record<string, unknown> = {
      text: scrubbedText,
      project,
    };
    if (scrubbedTitle !== undefined && scrubbedTitle.trim().length > 0) {
      body.title = scrubbedTitle;
    }
    if (params.type) {
      body.type = params.type;
    }
    if (scrubbedMetadata !== undefined) {
      body.metadata = scrubbedMetadata;
    }

    const res = await this.requestJson('POST', '/api/memory/save', {
      includeAuth: true,
      body,
    });

    if (!res.ok) {
      return {
        ok: false,
        offline: res.offline,
        saved: false,
        status: res.status,
        error: res.error,
      };
    }

    try {
      const parsed = JSON.parse(res.bodyText || '{}') as Record<string, unknown>;
      if (parsed.success === false || parsed.saved === false) {
        return {
          ok: false,
          offline: false,
          saved: false,
          status: res.status,
          error:
            typeof parsed.error === 'string'
              ? parsed.error
              : typeof parsed.message === 'string'
                ? parsed.message
                : 'Worker refused memory save',
        };
      }
      return {
        ok: true,
        offline: false,
        saved: true,
        status: res.status,
        id: typeof parsed.id === 'number' || typeof parsed.id === 'string' ? parsed.id : undefined,
      };
    } catch {
      return {
        ok: false,
        offline: false,
        saved: false,
        status: res.status,
        error: 'Invalid JSON in /api/memory/save response',
      };
    }
  }
}
