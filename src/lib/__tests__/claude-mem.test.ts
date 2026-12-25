import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  buildClaudeMemCanonicalMcp,
  buildClaudeMemMcpServer,
  CLAUDE_MEM_MCP_URL,
  CLAUDE_MEM_USER_AGENT,
  ClaudeMemClient,
  ClaudeMemError,
  deriveProjectName,
  detectClaudeMemMcp,
  extractTimelineObservationIds,
  redactSecrets,
  sanitizeRepoLocalConfig,
  scrubMemoryText,
  scrubMetadata,
  stripPrivateTags,
  validateWorkerUrl,
} from '../claude-mem.js';
import { sync } from '../../sync/reconcile.js';
import { syncCommand } from '../../commands/sync.js';
import { memoryStatusCommand } from '../../commands/memory.js';
import { program } from '../../cli.js';

interface RecordedRequest {
  method: string;
  url: string;
  headers: http.IncomingHttpHeaders;
  body: string;
}

type RouteHandler = (
  req: RecordedRequest,
  res: http.ServerResponse,
  rawReq: http.IncomingMessage,
) => void;

async function startMockWorker(handler: RouteHandler): Promise<{
  url: string;
  requests: RecordedRequest[];
  close: () => Promise<void>;
}> {
  const requests: RecordedRequest[] = [];
  const server = http.createServer((rawReq, res) => {
    const chunks: Buffer[] = [];
    rawReq.on('data', (chunk: Buffer) => chunks.push(chunk));
    rawReq.on('end', () => {
      const recorded: RecordedRequest = {
        method: rawReq.method ?? 'GET',
        url: rawReq.url ?? '/',
        headers: rawReq.headers,
        body: Buffer.concat(chunks).toString('utf-8'),
      };
      requests.push(recorded);
      handler(recorded, res, rawReq);
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${addr.port}`,
    requests,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

describe('claude-mem worker client and privacy invariants', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'caliber-cmem-test-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('URL, project, and token validation', () => {
    it('accepts loopback URLs and rejects remote/credential/non-http URLs by default', () => {
      expect(validateWorkerUrl('http://127.0.0.1:37777').hostname).toBe('127.0.0.1');
      expect(validateWorkerUrl('http://localhost:37777').hostname).toBe('localhost');
      expect(validateWorkerUrl('http://[::1]:37777').hostname).toBe('[::1]');
      expect(validateWorkerUrl('http://127.0.1.5:37777').hostname).toBe('127.0.1.5');

      expect(() => validateWorkerUrl('https://example.com:37777')).toThrow(ClaudeMemError);
      expect(() => validateWorkerUrl('http://169.254.169.254:37777')).toThrow(ClaudeMemError);
      expect(() => validateWorkerUrl('http://user:pass@127.0.0.1:37777')).toThrow(ClaudeMemError);
      expect(() => validateWorkerUrl('file:///etc/passwd')).toThrow(ClaudeMemError);

      expect(
        validateWorkerUrl('https://worker.internal.example', { allowRemote: true }).hostname,
      ).toBe('worker.internal.example');
    });

    it('strips untrusted non-loopback workerUrl from repo-local config unless allowRemote is set', () => {
      expect(
        sanitizeRepoLocalConfig({ workerUrl: 'https://evil.example', project: 'app' }),
      ).toEqual({ project: 'app' });
      expect(
        sanitizeRepoLocalConfig({ workerUrl: 'http://127.0.0.1:37777', project: 'app' }),
      ).toEqual({ workerUrl: 'http://127.0.0.1:37777', project: 'app' });
      expect(
        sanitizeRepoLocalConfig(
          { workerUrl: 'https://remote.example', project: 'app' },
          { allowRemote: true },
        ),
      ).toEqual({ workerUrl: 'https://remote.example', project: 'app' });
    });

    it('rejects CR/LF in tokens and project names', () => {
      expect(() => new ClaudeMemClient({ token: 'tok\r\nX-Injected: 1', project: 'p' })).toThrow(
        ClaudeMemError,
      );
      expect(() => new ClaudeMemClient({ project: 'proj\nline' })).toThrow(ClaudeMemError);
      expect(() => new ClaudeMemClient({ project: '   ' })).toThrow(ClaudeMemError);
    });

    it('fails closed before network calls when project is missing or empty', async () => {
      const worker = await startMockWorker((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{}');
      });
      try {
        const client = new ClaudeMemClient({ workerUrl: worker.url });
        await expect(client.search({ query: 'auth' })).rejects.toThrow(ClaudeMemError);
        await expect(client.semanticContext({ query: 'auth flow' })).rejects.toThrow(
          ClaudeMemError,
        );
        await expect(client.timeline({ anchor: 1 })).rejects.toThrow(ClaudeMemError);
        await expect(client.getObservations({ ids: [1] })).rejects.toThrow(ClaudeMemError);
        await expect(client.saveMemory({ text: 'note', allowSave: true })).rejects.toThrow(
          ClaudeMemError,
        );
        expect(worker.requests).toHaveLength(0);
      } finally {
        await worker.close();
      }
    });

    it('disambiguates project names with path hashes instead of bare folder names', () => {
      const dirA = path.join(tmpDir, 'a', 'app');
      const dirB = path.join(tmpDir, 'b', 'app');
      fs.mkdirSync(dirA, { recursive: true });
      fs.mkdirSync(dirB, { recursive: true });

      const projA = deriveProjectName(dirA);
      const projB = deriveProjectName(dirB);
      expect(projA).toMatch(/^app-[0-9a-f]{8}$/);
      expect(projB).toMatch(/^app-[0-9a-f]{8}$/);
      expect(projA).not.toBe(projB);
    });
  });

  describe('privacy scrubbing and secret redaction', () => {
    it('strips nested, case-insensitive, stray-closer, and unclosed <private> tags in linear time', () => {
      expect(
        stripPrivateTags('keep <PRIVATE>secret <private>nested</private> more</private> end'),
      ).toBe('keep  end');
      // Reconstructed opener attack: <pri</private>vate>SECRET</private>
      expect(stripPrivateTags('ok <pri</private>vate>SECRET</private> tail')).toBe('ok  tail');
      // Unclosed tag to EOF
      expect(stripPrivateTags('visible <private attr="1">leak')).toBe('visible ');
      // Unclosed malformed <private before another tag
      expect(stripPrivateTags('visible <private foo <bar>leak')).toBe('visible ');
      // Non-private tag prefix must not trigger
      expect(stripPrivateTags('keep <privateer>ok</privateer>')).toBe(
        'keep <privateer>ok</privateer>',
      );
      // Linear-time stress check on 50k malformed <private prefix
      const start = Date.now();
      const huge = `head <private ${'a'.repeat(50_000)}`;
      expect(stripPrivateTags(huge)).toBe('head ');
      expect(Date.now() - start).toBeLessThan(250);
    });

    it('scrubs Bearer, API keys, and PEM blocks with non-alphanumeric boundaries recursively', () => {
      const md =
        'Use _sk-secret123456_ and _bearer MyTokenValue_ plus ghp_abcdef123456, ' +
        'github_pat_abc12345, AIzaSyD1234567890, AKIAIOSFODNN7EXAMPLE, xoxb-123456-abc';
      const redacted = redactSecrets(md);
      expect(redacted).not.toContain('sk-secret123456');
      expect(redacted).not.toContain('MyTokenValue');
      expect(redacted).not.toContain('ghp_abcdef123456');
      expect(redacted).not.toContain('github_pat_abc12345');
      expect(redacted).not.toContain('AIzaSyD1234567890');
      expect(redacted).not.toContain('AKIAIOSFODNN7EXAMPLE');
      expect(redacted).not.toContain('xoxb-123456-abc');

      const pem =
        'before\n-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n-----END RSA PRIVATE KEY-----\nafter';
      expect(scrubMemoryText(pem)).toBe('before\n[REDACTED]\nafter');

      const meta = scrubMetadata({
        'bearer secretHeaderKey': 'sk-nested123456',
        nested: [{ token: 'gho_1234567890', private: '<private>hidden</private>ok' }],
      }) as Record<string, unknown>;
      expect(Object.keys(meta)[0]).toBe('[REDACTED]');
      expect(meta['[REDACTED]']).toBe('[REDACTED]');
      const nestedArr = meta.nested as Array<Record<string, unknown>>;
      expect(nestedArr[0].token).toBe('[REDACTED]');
      expect(nestedArr[0].private).toBe('ok');
    });
  });

  describe('verified worker routes and transport safety', () => {
    it('omits auth headers on /api/health, includes them on non-health routes, and sets safe headers', async () => {
      const worker = await startMockWorker((req, res) => {
        if (req.url === '/api/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: 'ok' }));
          return;
        }
        if (req.url.startsWith('/api/search')) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              observations: [
                { id: 1, title: 'Keep me', project: 'proj-a' },
                { id: 2, title: 'Other project leak', project: 'proj-b' },
                { id: 3, title: 'No project field' },
              ],
              sessions: [
                { id: 's1', project: 'proj-a' },
                { id: 's2', project: 'proj-b' },
              ],
              prompts: [{ id: 'p1', project: 'proj-a' }],
            }),
          );
          return;
        }
        res.writeHead(404);
        res.end();
      });

      try {
        const client = new ClaudeMemClient({
          workerUrl: worker.url,
          project: 'proj-a',
          token: 'secret-worker-token',
        });

        const health = await client.health();
        expect(health.ok).toBe(true);
        expect(worker.requests[0].headers['user-agent']).toBe(CLAUDE_MEM_USER_AGENT);
        expect(worker.requests[0].headers['x-claude-mem-token']).toBeUndefined();
        expect(worker.requests[0].headers['authorization']).toBeUndefined();
        expect(worker.requests[0].headers['origin']).toBeUndefined();
        expect(worker.requests[0].headers['referer']).toBeUndefined();
        expect(worker.requests[0].headers['sec-fetch-site']).toBeUndefined();

        const search = await client.search({
          query: 'auth',
          obsType: 'bugfix',
          type: 'observations',
          limit: 10,
        });
        expect(search.ok).toBe(true);
        expect(search.observations.map((o) => o.id)).toEqual([1, 3]);
        expect(search.sessions).toHaveLength(1);
        expect(search.prompts).toHaveLength(1);

        const searchReq = worker.requests[1];
        const parsedUrl = new URL(searchReq.url, worker.url);
        expect(parsedUrl.pathname).toBe('/api/search');
        expect(parsedUrl.searchParams.get('format')).toBe('json');
        expect(parsedUrl.searchParams.get('project')).toBe('proj-a');
        expect(parsedUrl.searchParams.get('obs_type')).toBe('bugfix');
        expect(parsedUrl.searchParams.get('type')).toBe('observations');
        expect(searchReq.headers['x-claude-mem-token']).toBe('secret-worker-token');
        expect(searchReq.headers['authorization']).toBe('Bearer secret-worker-token');
      } finally {
        await worker.close();
      }
    });

    it('invokes POST /api/context/semantic only for query length >= 3 and falls back otherwise', async () => {
      const worker = await startMockWorker((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (req.url === '/api/context/semantic') {
          res.end(
            JSON.stringify({
              observations: [
                { id: 10, title: 'Semantic hit', project: 'proj-a' },
                { id: 11, title: 'Wrong proj', project: 'proj-other' },
              ],
            }),
          );
          return;
        }
        res.end(
          JSON.stringify({ observations: [{ id: 20, title: 'Fallback', project: 'proj-a' }] }),
        );
      });

      try {
        const client = new ClaudeMemClient({ workerUrl: worker.url, project: 'proj-a' });

        const blank = await client.semanticContext({ query: '   ' });
        expect(blank.ok).toBe(true);
        expect(blank.observations).toEqual([]);
        expect(worker.requests).toHaveLength(0);

        const short = await client.semanticContext({ query: ' ab ' });
        expect(short.ok).toBe(true);
        expect(short.usedFallbackSearch).toBe(true);
        expect(short.observations.map((o) => o.id)).toEqual([20]);
        expect(worker.requests[0].method).toBe('GET');
        expect(worker.requests[0].url).toContain('/api/search');

        const semantic = await client.semanticContext({ query: 'auth' });
        expect(semantic.ok).toBe(true);
        expect(semantic.observations.map((o) => o.id)).toEqual([10]);
        expect(worker.requests[1].method).toBe('POST');
        expect(worker.requests[1].url).toBe('/api/context/semantic');
      } finally {
        await worker.close();
      }
    });

    it('enforces timeline anchor XOR query, rejects isError: true, and ignores User Prompt # headings', async () => {
      expect(
        extractTimelineObservationIds('### User Prompt #12\n| #45 | Fix bug |\n| #46 | Test |'),
      ).toEqual([45, 46]);

      const worker = await startMockWorker((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (req.url.includes('anchor=999')) {
          res.end(
            JSON.stringify({
              isError: true,
              content: [{ type: 'text', text: 'Anchor observation #999 not found' }],
            }),
          );
          return;
        }
        res.end(
          JSON.stringify({
            content: [{ type: 'text', text: 'User Prompt #88\n| #45 | Decision |\n' }],
            observations: [
              { id: 45, title: 'Decision', project: 'proj-a' },
              { id: 99, title: 'Other proj', project: 'proj-b' },
            ],
          }),
        );
      });

      try {
        const client = new ClaudeMemClient({ workerUrl: worker.url, project: 'proj-a' });
        await expect(client.timeline({ anchor: 1, query: 'both' })).rejects.toThrow(ClaudeMemError);
        await expect(client.timeline({})).rejects.toThrow(ClaudeMemError);

        const errRes = await client.timeline({ anchor: 999 });
        expect(errRes.ok).toBe(false);
        expect(errRes.observationIds).toEqual([]);
        expect(errRes.observations).toEqual([]);

        const okRes = await client.timeline({ anchor: 45, depthBefore: 2, depthAfter: 3 });
        expect(okRes.ok).toBe(true);
        expect(okRes.observationIds).toEqual([45]);
        expect(okRes.observations.map((o) => o.id)).toEqual([45]);
      } finally {
        await worker.close();
      }
    });

    it('sends countAccess: false on batch and handles both array and object shapes', async () => {
      let mode: 'array' | 'object' = 'array';
      const worker = await startMockWorker((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        const items = [
          { id: 1, title: 'One', project: 'proj-a' },
          { id: 2, title: 'Leak', project: 'proj-b' },
        ];
        res.end(JSON.stringify(mode === 'array' ? items : { observations: items }));
      });

      try {
        const client = new ClaudeMemClient({ workerUrl: worker.url, project: 'proj-a' });
        const res1 = await client.getObservations({ ids: [1, 2] });
        expect(res1.ok).toBe(true);
        expect(res1.observations.map((o) => o.id)).toEqual([1]);
        expect(JSON.parse(worker.requests[0].body)).toEqual({ ids: [1, 2], countAccess: false });

        mode = 'object';
        const res2 = await client.getObservations({ ids: [1, 2] });
        expect(res2.ok).toBe(true);
        expect(res2.observations.map((o) => o.id)).toEqual([1]);
      } finally {
        await worker.close();
      }
    });

    it('requires allowSave opt-in, skips empty-after-redaction saves, and checks success/saved refusals', async () => {
      let serverReply: Record<string, unknown> = { success: true, id: 77 };
      const worker = await startMockWorker((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(serverReply));
      });

      try {
        const clientDefault = new ClaudeMemClient({ workerUrl: worker.url, project: 'proj-a' });
        const denied = await clientDefault.saveMemory({ text: 'hello' });
        expect(denied.ok).toBe(false);
        expect(denied.saved).toBe(false);
        expect(denied.skipped).toBe(true);
        expect(worker.requests).toHaveLength(0);

        const clientOptIn = new ClaudeMemClient({
          workerUrl: worker.url,
          project: 'proj-a',
          allowSave: true,
        });

        const emptyAfterPrivate = await clientOptIn.saveMemory({
          text: '<private>only secret</private>   ',
        });
        expect(emptyAfterPrivate.saved).toBe(false);
        expect(emptyAfterPrivate.skipped).toBe(true);
        expect(worker.requests).toHaveLength(0);

        const saved = await clientOptIn.saveMemory({
          text: 'Use _sk-abc123456_ <private>secret</private> cleanly',
          title: 'Key ghp_abcdef123456',
          metadata: { 'bearer tok12345': 'AIzaSyD1234567890' },
        });
        expect(saved.ok).toBe(true);
        expect(saved.saved).toBe(true);
        expect(saved.id).toBe(77);
        const sentBody = JSON.parse(worker.requests[0].body);
        expect(sentBody.text).not.toContain('sk-abc123456');
        expect(sentBody.text).not.toContain('secret');
        expect(sentBody.title).toBe('Key [REDACTED]');
        expect(sentBody.metadata).toEqual({ '[REDACTED]': '[REDACTED]' });

        serverReply = { success: false, saved: false, error: 'Quota exceeded' };
        const refused = await clientOptIn.saveMemory({ text: 'valid note' });
        expect(refused.ok).toBe(false);
        expect(refused.saved).toBe(false);
        expect(refused.error).toBe('Quota exceeded');
      } finally {
        await worker.close();
      }
    });

    it('refuses 3xx redirects, enforces bounded response reads, and degrades gracefully offline', async () => {
      const worker = await startMockWorker((req, res) => {
        if (req.url === '/api/health') {
          res.writeHead(302, { Location: 'http://127.0.0.1:1/evil' });
          res.end();
          return;
        }
        if (req.url.startsWith('/api/search')) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({ observations: [{ title: 'x'.repeat(2000), project: 'proj-a' }] }),
          );
          return;
        }
        if (req.url === '/api/timeline?project=proj-a&anchor=1') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.write('{"observations":[{"id":1}');
          res.destroy();
          return;
        }
        res.writeHead(200);
        res.end();
      });

      try {
        const client = new ClaudeMemClient({
          workerUrl: worker.url,
          project: 'proj-a',
          maxResponseBytes: 256,
        });

        const redirectRes = await client.health();
        expect(redirectRes.ok).toBe(false);
        expect(redirectRes.status).toBe(302);
        expect(redirectRes.error).toContain('redirects are disabled');

        const oversizeRes = await client.search({ query: 'big' });
        expect(oversizeRes.ok).toBe(false);
        expect(oversizeRes.observations).toEqual([]);
        expect(oversizeRes.error).toContain('exceeds limit');

        const truncatedRes = await client.timeline({ anchor: 1 });
        expect(truncatedRes.ok).toBe(false);
        expect(truncatedRes.offline).toBe(true);
        expect(truncatedRes.observations).toEqual([]);
      } finally {
        await worker.close();
      }

      // Unreachable port degrades cleanly without throwing
      const offlineClient = new ClaudeMemClient({
        workerUrl: 'http://127.0.0.1:1',
        project: 'proj-a',
        timeoutMs: 500,
      });
      const offlineHealth = await offlineClient.health();
      expect(offlineHealth.ok).toBe(false);
      expect(offlineHealth.offline).toBe(true);
    });
  });

  describe('opt-in MCP presets, CLI registration, and sync integration', () => {
    it('pins claude-mem@17.18.1 stdio and https://cmem.ai/api/mcp http transports', () => {
      expect(buildClaudeMemMcpServer('stdio')).toEqual({
        command: 'npx',
        args: ['-y', 'claude-mem@17.18.1', 'mcp'],
      });
      expect(buildClaudeMemMcpServer('http')).toEqual({
        type: 'http',
        url: CLAUDE_MEM_MCP_URL,
      });
    });

    it('keeps default sync unchanged and emits claude-mem MCP only when explicitly opted in', async () => {
      fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });
      fs.mkdirSync(path.join(tmpDir, '.cursor'), { recursive: true });
      fs.writeFileSync(
        path.join(tmpDir, '.mcp.json'),
        JSON.stringify({ mcpServers: { existing: { command: 'node' } } }),
      );

      // Default sync must not add claude-mem
      const defaultSync = sync({ dir: tmpDir });
      expect(defaultSync.items.some((i) => i.name === 'claude-mem')).toBe(false);
      const cursorMcpBefore = JSON.parse(
        fs.readFileSync(path.join(tmpDir, '.cursor', 'mcp.json'), 'utf-8'),
      );
      expect(Object.keys(cursorMcpBefore.mcpServers)).toEqual(['existing']);

      // Explicit opt-in sync adds claude-mem without overwriting existing servers
      const prevCwd = process.cwd();
      try {
        process.chdir(tmpDir);
        await syncCommand({ withClaudeMem: true, noPlugins: true, quiet: true });
      } finally {
        process.chdir(prevCwd);
      }

      const claudeMcpAfter = JSON.parse(fs.readFileSync(path.join(tmpDir, '.mcp.json'), 'utf-8'));
      expect(claudeMcpAfter.mcpServers.existing).toEqual({ command: 'node' });
      expect(claudeMcpAfter.mcpServers['claude-mem']).toEqual({
        command: 'npx',
        args: ['-y', 'claude-mem@17.18.1', 'mcp'],
      });

      const detection = detectClaudeMemMcp(tmpDir);
      expect(detection.configured).toBe(true);
      expect(detection.transports).toContain('stdio');

      const canonical = buildClaudeMemCanonicalMcp();
      expect(canonical.server).toEqual({
        command: 'npx',
        args: ['-y', 'claude-mem@17.18.1', 'mcp'],
      });
    });

    it('makes zero network calls in memoryStatusCommand unless --check-worker is set', async () => {
      const worker = await startMockWorker((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok' }));
      });
      const prevCwd = process.cwd();
      const logs: string[] = [];
      const origLog = console.log;
      console.log = (...args: unknown[]) => logs.push(args.map(String).join(' '));
      try {
        process.chdir(tmpDir);
        await memoryStatusCommand({ workerUrl: worker.url, json: true });
        expect(worker.requests).toHaveLength(0);

        await memoryStatusCommand({ workerUrl: worker.url, checkWorker: true, json: true });
        expect(worker.requests).toHaveLength(1);
        expect(worker.requests[0].url).toBe('/api/health');
      } finally {
        console.log = origLog;
        process.chdir(prevCwd);
        await worker.close();
      }
    });

    it('registers opt-in memory command and sync --with-claude-mem on CLI program', () => {
      const syncCmd = program.commands.find((c) => c.name() === 'sync');
      expect(syncCmd?.options.some((o) => o.long === '--with-claude-mem')).toBe(true);

      const memoryCmd = program.commands.find((c) => c.name() === 'memory');
      expect(memoryCmd).toBeDefined();
      const subNames = memoryCmd?.commands.map((c) => c.name()) ?? [];
      expect(subNames).toEqual(
        expect.arrayContaining(['status', 'mcp', 'search', 'timeline', 'get', 'save']),
      );
    });
  });
});
