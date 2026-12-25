import chalk from 'chalk';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildClaudeMemMcpServer,
  ClaudeMemClient,
  type ClaudeMemSearchCategory,
  deriveProjectName,
  detectClaudeMemMcp,
} from '../lib/claude-mem.js';
import { deepMerge } from '../sync/reconcile.js';

interface MemoryCommonOptions {
  workerUrl?: string;
  project?: string;
  token?: string;
  allowRemote?: boolean;
  json?: boolean;
}

function buildClient(options: MemoryCommonOptions): ClaudeMemClient {
  const project =
    options.project !== undefined ? options.project : deriveProjectName(process.cwd());
  return new ClaudeMemClient({
    workerUrl: options.workerUrl ?? process.env.CLAUDE_MEM_WORKER_URL,
    token: options.token ?? process.env.CLAUDE_MEM_TOKEN,
    allowRemote: options.allowRemote === true,
    project,
  });
}

function handleCommandError(error: unknown, asJson?: boolean): void {
  const message = error instanceof Error ? error.message : String(error);
  if (asJson) {
    console.log(JSON.stringify({ ok: false, error: message }, null, 2));
  } else {
    console.error(chalk.red(message));
  }
  process.exitCode = 1;
}

export async function memoryStatusCommand(
  options: MemoryCommonOptions & { checkWorker?: boolean } = {},
): Promise<void> {
  try {
    const dir = process.cwd();
    const mcp = detectClaudeMemMcp(dir);
    const project = options.project ?? deriveProjectName(dir);
    const worker = options.checkWorker ? await buildClient(options).health() : null;

    if (options.json) {
      console.log(JSON.stringify({ project, mcp, worker }, null, 2));
      return;
    }

    console.log(chalk.bold('\nClaude-Mem Status (Opt-In)\n'));
    console.log(`  Project: ${chalk.cyan(project)}`);
    console.log(
      `  MCP:     ${mcp.configured ? chalk.green(`configured (${mcp.transports.join(', ')})`) : chalk.dim('not configured')}`,
    );
    for (const loc of mcp.locations) {
      console.log(chalk.dim(`    - ${path.relative(dir, loc)}`));
    }
    if (worker) {
      if (worker.ok) {
        console.log(`  Worker:  ${chalk.green('online')}`);
      } else {
        console.log(
          `  Worker:  ${chalk.yellow(worker.offline ? 'offline' : 'error')} ${chalk.dim(worker.error ?? '')}`,
        );
      }
    } else {
      console.log(chalk.dim('  Worker:  not checked (pass --check-worker to probe /api/health)'));
    }
    console.log();
  } catch (error) {
    handleCommandError(error, options.json);
  }
}

export async function memoryMcpCommand(
  options: { transport?: string; write?: boolean; json?: boolean } = {},
): Promise<void> {
  const transport = options.transport === 'http' ? 'http' : 'stdio';
  const entry =
    transport === 'http' ? buildClaudeMemMcpServer('http') : buildClaudeMemMcpServer('stdio');
  const dir = process.cwd();
  const written: string[] = [];

  if (options.write) {
    const targets = [path.join(dir, '.mcp.json')];
    if (fs.existsSync(path.join(dir, '.cursor'))) {
      targets.push(path.join(dir, '.cursor', 'mcp.json'));
    }
    for (const target of targets) {
      let base: Record<string, unknown> = {};
      if (fs.existsSync(target)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(target, 'utf-8'));
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            base = parsed as Record<string, unknown>;
          }
        } catch {
          console.error(chalk.red(`Invalid JSON in ${path.relative(dir, target)}; skipping`));
          process.exitCode = 1;
          return;
        }
      }
      const merged = deepMerge(base, { mcpServers: { 'claude-mem': entry } });
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, `${JSON.stringify(merged, null, 2)}\n`);
      written.push(path.relative(dir, target));
    }
  }

  if (options.json) {
    console.log(
      JSON.stringify({ transport, mcpServers: { 'claude-mem': entry }, written }, null, 2),
    );
    return;
  }

  if (options.write) {
    console.log(chalk.bold(`\nConfigured claude-mem MCP (${transport}):\n`));
    for (const relPath of written) {
      console.log(`  ${chalk.green('wrote')}  ${relPath}`);
    }
    console.log();
  } else {
    console.log(JSON.stringify({ mcpServers: { 'claude-mem': entry } }, null, 2));
  }
}

export async function memorySearchCommand(
  query: string,
  options: MemoryCommonOptions & {
    obsType?: string;
    type?: ClaudeMemSearchCategory;
    limit?: string;
    semantic?: boolean;
  } = {},
): Promise<void> {
  try {
    const client = buildClient(options);
    const limit = options.limit !== undefined ? Number(options.limit) : undefined;
    const result = options.semantic
      ? await client.semanticContext({ query, obsType: options.obsType, limit })
      : await client.search({ query, obsType: options.obsType, type: options.type, limit });

    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (!result.ok) {
      console.log(
        chalk.yellow(
          result.offline
            ? `Claude-Mem worker offline (${result.error ?? 'unreachable'})`
            : `Claude-Mem search failed: ${result.error ?? 'unknown error'}`,
        ),
      );
      return;
    }

    console.log(chalk.bold(`\nObservations (${result.observations.length})\n`));
    for (const obs of result.observations) {
      const id = obs.id !== undefined ? `#${obs.id}` : '#?';
      const title = obs.title ?? obs.text ?? '';
      console.log(`  ${chalk.cyan(id)}  ${String(title).slice(0, 100)}`);
    }
    console.log();
  } catch (error) {
    handleCommandError(error, options.json);
  }
}

export async function memoryTimelineCommand(
  options: MemoryCommonOptions & {
    anchor?: string;
    query?: string;
    depthBefore?: string;
    depthAfter?: string;
  } = {},
): Promise<void> {
  try {
    const client = buildClient(options);
    const result = await client.timeline({
      anchor: options.anchor,
      query: options.query,
      depthBefore: options.depthBefore !== undefined ? Number(options.depthBefore) : undefined,
      depthAfter: options.depthAfter !== undefined ? Number(options.depthAfter) : undefined,
    });

    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (!result.ok) {
      console.log(
        chalk.yellow(
          result.offline
            ? `Claude-Mem worker offline (${result.error ?? 'unreachable'})`
            : `Claude-Mem timeline failed: ${result.error ?? 'unknown error'}`,
        ),
      );
      return;
    }

    console.log(chalk.bold(`\nTimeline IDs: ${result.observationIds.join(', ') || 'none'}\n`));
    for (const obs of result.observations) {
      const id = obs.id !== undefined ? `#${obs.id}` : '#?';
      console.log(`  ${chalk.cyan(id)}  ${String(obs.title ?? obs.text ?? '').slice(0, 100)}`);
    }
    console.log();
  } catch (error) {
    handleCommandError(error, options.json);
  }
}

export async function memoryGetCommand(
  ids: string[],
  options: MemoryCommonOptions = {},
): Promise<void> {
  try {
    const client = buildClient(options);
    const result = await client.getObservations({ ids });

    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (!result.ok) {
      console.log(
        chalk.yellow(
          result.offline
            ? `Claude-Mem worker offline (${result.error ?? 'unreachable'})`
            : `Claude-Mem batch failed: ${result.error ?? 'unknown error'}`,
        ),
      );
      return;
    }

    for (const obs of result.observations) {
      const id = obs.id !== undefined ? `#${obs.id}` : '#?';
      console.log(chalk.bold(`${id} ${String(obs.title ?? '')}`.trim()));
      if (obs.text || obs.narrative) {
        console.log(String(obs.text ?? obs.narrative));
      }
      console.log();
    }
  } catch (error) {
    handleCommandError(error, options.json);
  }
}

export async function memorySaveCommand(
  text: string,
  options: MemoryCommonOptions & {
    allowSave?: boolean;
    title?: string;
    type?: string;
  } = {},
): Promise<void> {
  try {
    const client = buildClient(options);
    const result = await client.saveMemory({
      text,
      title: options.title,
      type: options.type,
      allowSave: options.allowSave === true,
    });

    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
      if (!result.ok) process.exitCode = 1;
      return;
    }

    if (!result.ok || !result.saved) {
      const reason = result.error ?? 'Save skipped or failed';
      console.log(chalk.yellow(reason));
      process.exitCode = 1;
      return;
    }

    console.log(
      chalk.green('✓') + ` Saved memory${result.id !== undefined ? ` (#${result.id})` : ''}`,
    );
  } catch (error) {
    handleCommandError(error, options.json);
  }
}
