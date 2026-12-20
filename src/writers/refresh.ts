import fs from 'fs';
import path from 'path';
import { appendManagedBlocks, type TargetAgent } from './pre-commit-block.js';
import { assertSafeFilename, assertWithinCwd } from '../lib/sanitize.js';

export interface RefreshDocs {
  agentsMd?: string | null;
  claudeMd?: string | null;
  claudeRules?: Array<{ filename: string; content: string }> | null;
  readmeMd?: string | null;
  cursorrules?: string | null;
  cursorRules?: Array<{ filename: string; content: string }> | null;
  copilotInstructions?: string | null;
  copilotInstructionFiles?: Array<{ filename: string; content: string }> | null;
}

function inferActiveTargets(docs: RefreshDocs): TargetAgent[] {
  const targets: TargetAgent[] = [];
  if (docs.claudeMd) targets.push('claude');
  if (docs.cursorrules || docs.cursorRules) targets.push('cursor');
  if (docs.copilotInstructions || docs.copilotInstructionFiles) targets.push('github-copilot');
  if (docs.agentsMd) targets.push('codex');
  return targets;
}

function refreshPath(dir: string, relPath: string): string {
  return (dir === '.' ? relPath : path.join(dir, relPath)).replace(/\\/g, '/');
}

/**
 * Every file a refresh of `dir` would write, relative to the project root.
 * Filenames come from LLM output, so each one is validated as a single safe
 * segment; the result is what callers snapshot, back up and then write.
 */
export function getRefreshTargetPaths(docs: Record<string, unknown>, dir: string = '.'): string[] {
  const p = (relPath: string): string => refreshPath(dir, relPath);
  const group = (value: unknown, prefix: string, label: string): string[] => {
    if (!Array.isArray(value)) return [];
    return value.map((entry) =>
      p(`${prefix}/${assertSafeFilename((entry as { filename?: unknown })?.filename, label)}`),
    );
  };

  const files: string[] = [];
  if (docs.agentsMd) files.push(p('AGENTS.md'));
  if (docs.claudeMd) files.push(p('CLAUDE.md'));
  files.push(...group(docs.claudeRules, '.claude/rules', 'rule filename'));
  if (docs.readmeMd) files.push(p('README.md'));
  if (docs.cursorrules) files.push(p('.cursorrules'));
  files.push(...group(docs.cursorRules, '.cursor/rules', 'rule filename'));
  if (docs.copilotInstructions) files.push(p('.github/copilot-instructions.md'));
  files.push(
    ...group(docs.copilotInstructionFiles, '.github/instructions', 'instruction filename'),
  );
  return files;
}

function writeFileGroup(
  groupDir: string,
  files: Array<{ filename: string; content: string }>,
): string[] {
  assertWithinCwd(groupDir);
  fs.mkdirSync(groupDir, { recursive: true });
  return files.map((file) => {
    const filePath = path.join(groupDir, assertSafeFilename(file.filename, 'filename'));
    assertWithinCwd(filePath);
    fs.writeFileSync(filePath, file.content);
    return filePath.replace(/\\/g, '/');
  });
}

export function writeRefreshDocs(docs: RefreshDocs, dir: string = '.'): string[] {
  // Validate every target before touching the disk so a bad entry cannot leave
  // a half-written refresh behind.
  for (const target of getRefreshTargetPaths(docs as Record<string, unknown>, dir)) {
    assertWithinCwd(target);
  }

  const written: string[] = [];
  const targets = inferActiveTargets(docs);
  const p = (relPath: string): string => refreshPath(dir, relPath);
  const ensureParent = (filePath: string): void => {
    const parent = path.dirname(filePath);
    if (parent !== '.' && !fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
  };

  if (docs.agentsMd) {
    const filePath = p('AGENTS.md');
    ensureParent(filePath);
    fs.writeFileSync(filePath, appendManagedBlocks(docs.agentsMd, 'codex', targets));
    written.push(filePath);
  }

  if (docs.claudeMd) {
    const filePath = p('CLAUDE.md');
    ensureParent(filePath);
    fs.writeFileSync(filePath, appendManagedBlocks(docs.claudeMd, 'claude', targets));
    written.push(filePath);
  }

  if (docs.claudeRules) {
    written.push(...writeFileGroup(p(path.join('.claude', 'rules')), docs.claudeRules));
  }

  if (docs.readmeMd) {
    const filePath = p('README.md');
    ensureParent(filePath);
    fs.writeFileSync(filePath, docs.readmeMd);
    written.push(filePath);
  }

  if (docs.cursorrules) {
    const filePath = p('.cursorrules');
    ensureParent(filePath);
    fs.writeFileSync(filePath, docs.cursorrules);
    written.push(filePath);
  }

  if (docs.cursorRules) {
    written.push(...writeFileGroup(p(path.join('.cursor', 'rules')), docs.cursorRules));
  }

  if (docs.copilotInstructions) {
    const filePath = p(path.join('.github', 'copilot-instructions.md'));
    ensureParent(filePath);
    fs.writeFileSync(filePath, appendManagedBlocks(docs.copilotInstructions, 'copilot', targets));
    written.push(filePath);
  }

  if (docs.copilotInstructionFiles) {
    written.push(
      ...writeFileGroup(p(path.join('.github', 'instructions')), docs.copilotInstructionFiles),
    );
  }

  return written;
}
