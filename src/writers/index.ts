import fs from 'fs';
import path from 'path';
import { writeClaudeConfig } from './claude/index.js';
import { writeCursorConfig } from './cursor/index.js';
import { writeCodexConfig } from './codex/index.js';
import { writeGithubCopilotConfig } from './github-copilot/index.js';
import { writeOpencodeConfig } from './opencode/index.js';
import { createBackup, restoreBackup } from './backup.js';
import { ensureBuiltinSkills } from '../lib/builtin-skills.js';
import { MANIFEST_FILE } from '../constants.js';
import { assertSafeFilename, assertWithinCwd } from '../lib/sanitize.js';
import { readManifest, writeManifest, fileChecksum, type ManifestEntry } from './manifest.js';

export interface AgentSetup {
  targetAgent: ('claude' | 'cursor' | 'codex' | 'opencode' | 'github-copilot')[];
  deletions?: Array<{ filePath: string; reason: string }>;
  claude?: Parameters<typeof writeClaudeConfig>[0];
  cursor?: Parameters<typeof writeCursorConfig>[0];
  codex?: Parameters<typeof writeCodexConfig>[0];
  opencode?: Parameters<typeof writeOpencodeConfig>[0];
  copilot?: Parameters<typeof writeGithubCopilotConfig>[0];
}

export function writeSetup(setup: AgentSetup): {
  written: string[];
  deleted: string[];
  backupDir?: string;
} {
  // Everything below is derived from LLM output: validate every path that will
  // be written, backed up or deleted before the first byte hits the disk.
  const filesToWrite = getFilesToWrite(setup);
  for (const file of filesToWrite) assertWithinCwd(file);
  const filesToDelete = getDeletionPaths(setup).filter((f) => fs.existsSync(f));

  const existingFiles = [...filesToWrite.filter((f) => fs.existsSync(f)), ...filesToDelete];
  const backupDir = existingFiles.length > 0 ? createBackup(existingFiles) : undefined;

  const written: string[] = [];

  if (setup.targetAgent.includes('claude') && setup.claude) {
    setup.claude.activeTargets = setup.targetAgent;
    written.push(...writeClaudeConfig(setup.claude));
  }

  if (setup.targetAgent.includes('cursor') && setup.cursor) {
    written.push(...writeCursorConfig(setup.cursor));
  }

  if (setup.targetAgent.includes('codex') && setup.codex) {
    written.push(...writeCodexConfig(setup.codex));
  }

  if (setup.targetAgent.includes('opencode') && setup.opencode) {
    const agentsMdAlreadyWritten = written.includes('AGENTS.md');
    written.push(...writeOpencodeConfig(setup.opencode, agentsMdAlreadyWritten));
  }

  if (setup.targetAgent.includes('github-copilot') && setup.copilot) {
    written.push(...writeGithubCopilotConfig(setup.copilot));
  }

  const deleted: string[] = [];
  for (const filePath of filesToDelete) {
    assertWithinCwd(filePath);
    fs.unlinkSync(filePath);
    deleted.push(filePath);
  }

  written.push(...ensureBuiltinSkills());

  ensureGitignore();

  const entries: ManifestEntry[] = [
    ...written.map((file) => ({
      path: file,
      action: existingFiles.includes(file) ? ('modified' as const) : ('created' as const),
      checksum: fileChecksum(file),
      timestamp: new Date().toISOString(),
    })),
    ...deleted.map((file) => ({
      path: file,
      action: 'deleted' as const,
      checksum: '',
      timestamp: new Date().toISOString(),
    })),
  ];

  writeManifest({ version: 1, backupDir, entries });

  return { written, deleted, backupDir };
}

export function undoSetup(): { restored: string[]; removed: string[] } {
  const manifest = readManifest();
  if (!manifest) {
    throw new Error('No manifest found. Nothing to undo.');
  }

  // The manifest sits in the working tree, so its paths are untrusted as well.
  if (manifest.backupDir) assertWithinCwd(manifest.backupDir);
  for (const entry of manifest.entries) assertWithinCwd(entry.path);

  const restored: string[] = [];
  const removed: string[] = [];

  for (const entry of manifest.entries) {
    if (entry.action === 'created') {
      if (fs.existsSync(entry.path)) {
        fs.unlinkSync(entry.path);
        removed.push(entry.path);
      }
    } else if ((entry.action === 'modified' || entry.action === 'deleted') && manifest.backupDir) {
      if (restoreBackup(manifest.backupDir, entry.path)) {
        restored.push(entry.path);
      }
    }
  }

  if (fs.existsSync(MANIFEST_FILE)) {
    fs.unlinkSync(MANIFEST_FILE);
  }

  return { restored, removed };
}

/**
 * True when the path is `.git` or lives under any `.git` directory. Compared
 * case-insensitively: Windows and default macOS volumes treat `.GIT` as `.git`.
 */
function targetsGitDir(filePath: string): boolean {
  const rel = path.relative(process.cwd(), path.resolve(process.cwd(), filePath));
  return rel.split(path.sep).some((segment) => segment.toLowerCase() === '.git');
}

/** Deletion targets requested by the LLM, validated as paths inside the project. */
export function getDeletionPaths(setup: Pick<AgentSetup, 'deletions'>): string[] {
  return (setup.deletions || []).map((d) => {
    if (!d || typeof d.filePath !== 'string' || d.filePath.length === 0) {
      throw new Error('Invalid deletion entry: expected a non-empty filePath');
    }
    assertWithinCwd(d.filePath);
    if (targetsGitDir(d.filePath)) {
      throw new Error(`Refusing to delete ${d.filePath}: .git is never a valid deletion target`);
    }
    return d.filePath;
  });
}

/**
 * Every file `writeSetup` would create or overwrite, relative to the project
 * root. Throws on any name that is not a safe single path segment.
 */
export function getFilesToWrite(setup: AgentSetup): string[] {
  const files: string[] = [];
  const rule = (r: { filename: string }) => assertSafeFilename(r.filename, 'rule filename');
  const skill = (s: { name: string }) => assertSafeFilename(s.name, 'skill name');

  if (setup.targetAgent.includes('claude') && setup.claude) {
    files.push('CLAUDE.md');
    if (setup.claude.mcpServers) files.push('.mcp.json');
    if (setup.claude.rules) {
      for (const r of setup.claude.rules) files.push(`.claude/rules/${rule(r)}`);
    }
    if (setup.claude.skills) {
      for (const s of setup.claude.skills) {
        files.push(
          `.claude/skills/${skill(s)
            .replace(/[^a-z0-9-]/gi, '-')
            .toLowerCase()}/SKILL.md`,
        );
      }
    }
  }

  if (setup.targetAgent.includes('cursor') && setup.cursor) {
    if (setup.cursor.cursorrules) files.push('.cursorrules');
    if (setup.cursor.rules) {
      for (const r of setup.cursor.rules) files.push(`.cursor/rules/${rule(r)}`);
    }
    if (setup.cursor.skills) {
      for (const s of setup.cursor.skills) files.push(`.cursor/skills/${skill(s)}/SKILL.md`);
    }
    if (setup.cursor.mcpServers) files.push('.cursor/mcp.json');
  }

  if (setup.targetAgent.includes('codex') && setup.codex) {
    files.push('AGENTS.md');
    if (setup.codex.skills) {
      for (const s of setup.codex.skills) files.push(`.agents/skills/${skill(s)}/SKILL.md`);
    }
  }

  if (setup.targetAgent.includes('opencode') && setup.opencode) {
    if (!setup.targetAgent.includes('codex')) {
      files.push('AGENTS.md');
    }
    if (setup.opencode.skills) {
      for (const s of setup.opencode.skills) files.push(`.opencode/skills/${skill(s)}/SKILL.md`);
    }
  }

  if (setup.targetAgent.includes('github-copilot') && setup.copilot) {
    if (setup.copilot.instructions) files.push('.github/copilot-instructions.md');
    if (setup.copilot.instructionFiles) {
      for (const f of setup.copilot.instructionFiles)
        files.push(
          `.github/instructions/${assertSafeFilename(f.filename, 'instruction filename')}`,
        );
    }
  }

  return files;
}

function ensureGitignore() {
  const gitignorePath = '.gitignore';
  if (fs.existsSync(gitignorePath)) {
    const content = fs.readFileSync(gitignorePath, 'utf-8');
    if (!content.includes('.caliber/')) {
      fs.appendFileSync(gitignorePath, '\n# Caliber local state\n.caliber/\n');
    }
  } else {
    fs.writeFileSync(gitignorePath, '# Caliber local state\n.caliber/\n');
  }
}
