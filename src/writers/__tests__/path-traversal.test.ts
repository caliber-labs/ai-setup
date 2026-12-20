import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { writeSetup, undoSetup, getFilesToWrite, type AgentSetup } from '../index.js';
import { writeRefreshDocs, getRefreshTargetPaths } from '../refresh.js';
import { writeClaudeConfig } from '../claude/index.js';
import { writeCursorConfig } from '../cursor/index.js';
import { writeGithubCopilotConfig } from '../github-copilot/index.js';
import { writeCodexConfig } from '../codex/index.js';
import { writeOpencodeConfig } from '../opencode/index.js';
import { collectFilesToWrite } from '../../commands/refresh.js';
import { collectSetupFiles } from '../../commands/setup-files.js';
import { tryLink } from '../../test/fs-helpers.js';

const TRAVERSAL_NAMES: Array<[string, string]> = [
  ['parent traversal', '../../outside/pwn.md'],
  ['backslash traversal', '..\\..\\outside\\pwn.md'],
  ['absolute path', '/tmp/caliber-pwn.md'],
  ['windows drive path', 'C:\\Windows\\pwn.md'],
  ['nested path', 'sub/dir/pwn.md'],
  ['null byte', 'pwn.md\0.png'],
  ['dot-dot', '..'],
];

describe('config writers resist path traversal', () => {
  let root: string;
  let project: string;
  let outside: string;
  let victim: string;
  let originalCwd: string;

  const outsideEntries = () => fs.readdirSync(outside).sort();

  beforeEach(() => {
    originalCwd = process.cwd();
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'caliber-writers-')));
    project = path.join(root, 'project');
    outside = path.join(root, 'outside');
    fs.mkdirSync(project);
    fs.mkdirSync(outside);
    victim = path.join(outside, 'victim.txt');
    fs.writeFileSync(victim, 'do not touch');
    process.chdir(project);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(root, { recursive: true, force: true });
  });

  describe('writeRefreshDocs', () => {
    it('writes legitimate docs, including rule groups', () => {
      const written = writeRefreshDocs({
        claudeMd: '# Project',
        claudeRules: [{ filename: 'api-conventions.md', content: 'rule' }],
        cursorRules: [{ filename: 'style.mdc', content: 'rule' }],
        copilotInstructionFiles: [{ filename: 'ts.instructions.md', content: 'rule' }],
      });

      expect(written).toContain('CLAUDE.md');
      expect(written).toContain('.claude/rules/api-conventions.md');
      expect(fs.existsSync('.cursor/rules/style.mdc')).toBe(true);
      expect(fs.existsSync('.github/instructions/ts.instructions.md')).toBe(true);
    });

    it.each(TRAVERSAL_NAMES)('rejects %s in claudeRules and writes nothing', (_l, filename) => {
      expect(() =>
        writeRefreshDocs({
          claudeMd: '# would be written first',
          claudeRules: [{ filename, content: 'pwned' }],
        }),
      ).toThrow(/Invalid rule filename/);

      expect(outsideEntries()).toEqual(['victim.txt']);
      // Validation runs before any write, so no half-applied refresh is left behind.
      expect(fs.existsSync('CLAUDE.md')).toBe(false);
    });

    it.each(TRAVERSAL_NAMES)('rejects %s in cursorRules', (_l, filename) => {
      expect(() => writeRefreshDocs({ cursorRules: [{ filename, content: 'pwned' }] })).toThrow(
        /Invalid rule filename/,
      );
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it.each(TRAVERSAL_NAMES)('rejects %s in copilotInstructionFiles', (_l, filename) => {
      expect(() =>
        writeRefreshDocs({ copilotInstructionFiles: [{ filename, content: 'pwned' }] }),
      ).toThrow(/Invalid instruction filename/);
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it('rejects a scope directory that escapes the project', () => {
      expect(() => writeRefreshDocs({ claudeMd: 'pwned' }, '../outside')).toThrow(/Path traversal/);
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it('rejects writes that would pass through a symlinked directory', (ctx) => {
      if (!tryLink(outside, path.join(project, '.claude'), 'dir')) ctx.skip();
      expect(() =>
        writeRefreshDocs({ claudeRules: [{ filename: 'pwn.md', content: 'pwned' }] }),
      ).toThrow(/Path traversal/);
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it('rejects overwriting a file through a symlinked target', (ctx) => {
      if (!tryLink(victim, path.join(project, 'CLAUDE.md'), 'file')) ctx.skip();
      expect(() => writeRefreshDocs({ claudeMd: 'pwned' })).toThrow(/Path traversal/);
      expect(fs.readFileSync(victim, 'utf-8')).toBe('do not touch');
    });

    it('collectFilesToWrite (snapshot/rollback list) rejects hostile filenames', () => {
      expect(() =>
        collectFilesToWrite({ claudeRules: [{ filename: '../../outside/victim.txt' }] }),
      ).toThrow(/Invalid rule filename/);
      expect(() => getRefreshTargetPaths({ cursorRules: 'not-an-array' })).not.toThrow();
    });
  });

  describe('writeSetup', () => {
    const baseSetup = (overrides: Partial<AgentSetup> = {}): AgentSetup => ({
      targetAgent: ['claude'],
      claude: { claudeMd: '# Project' },
      ...overrides,
    });

    it('writes a legitimate setup and performs an in-project deletion', () => {
      fs.mkdirSync('.claude/skills/stale', { recursive: true });
      fs.writeFileSync('.claude/skills/stale/SKILL.md', 'old');

      const result = writeSetup(
        baseSetup({
          claude: {
            claudeMd: '# Project',
            rules: [{ filename: 'api.md', content: 'rule' }],
            skills: [{ name: 'good-skill', description: 'd', content: 'body' }],
          },
          deletions: [{ filePath: '.claude/skills/stale/SKILL.md', reason: 'duplicate' }],
        }),
      );

      expect(result.written).toContain('CLAUDE.md');
      expect(fs.existsSync('.claude/rules/api.md')).toBe(true);
      expect(fs.existsSync('.claude/skills/good-skill/SKILL.md')).toBe(true);
      expect(fs.existsSync('.claude/skills/stale/SKILL.md')).toBe(false);
    });

    it.each([
      ['parent traversal', () => '../outside/victim.txt'],
      ['deep traversal', () => '../../../../../../../../../../etc/hosts'],
      ['absolute path outside the project', () => victim],
      ['traversal hidden behind a real dir', () => 'sub/../../outside/victim.txt'],
    ])('refuses a deletion with %s and deletes nothing', (_l, makePath) => {
      fs.mkdirSync('sub');
      fs.writeFileSync('CLAUDE.md', 'existing');

      expect(() =>
        writeSetup(baseSetup({ deletions: [{ filePath: makePath(), reason: 'cleanup' }] })),
      ).toThrow(/Path traversal/);

      expect(fs.readFileSync(victim, 'utf-8')).toBe('do not touch');
      // Validation happens before the first write: the existing file is untouched.
      expect(fs.readFileSync('CLAUDE.md', 'utf-8')).toBe('existing');
    });

    it('refuses a deletion that reaches outside through a symlinked directory', (ctx) => {
      if (!tryLink(outside, path.join(project, 'link'), 'dir')) ctx.skip();
      expect(() =>
        writeSetup(baseSetup({ deletions: [{ filePath: 'link/victim.txt', reason: 'x' }] })),
      ).toThrow(/Path traversal/);
      expect(fs.readFileSync(victim, 'utf-8')).toBe('do not touch');
    });

    it.each([
      ['.git/config'],
      ['.git/hooks/pre-commit'],
      ['.git'],
      ['./.git/config'],
      ['.GIT/config'],
      ['.Git/hooks/pre-commit'],
      ['sub/../.git/config'],
      ['packages/app/.git/config'],
    ])('refuses to delete %s and leaves the repository intact', (target) => {
      fs.mkdirSync('.git/hooks', { recursive: true });
      fs.writeFileSync('.git/config', '[core]');
      fs.writeFileSync('.git/hooks/pre-commit', '#!/bin/sh');
      fs.mkdirSync('sub');
      fs.writeFileSync('CLAUDE.md', 'existing');

      expect(() =>
        writeSetup(baseSetup({ deletions: [{ filePath: target, reason: 'cleanup' }] })),
      ).toThrow(/\.git is never a valid deletion target/);

      expect(fs.readFileSync('.git/config', 'utf-8')).toBe('[core]');
      expect(fs.existsSync('.git/hooks/pre-commit')).toBe(true);
      expect(fs.readFileSync('CLAUDE.md', 'utf-8')).toBe('existing');
    });

    it('refuses .git deletions in the preview as well', () => {
      expect(() =>
        collectSetupFiles({
          claude: { claudeMd: '#' },
          deletions: [{ filePath: '.git/hooks/pre-commit', reason: 'x' }],
        }),
      ).toThrow(/\.git is never a valid deletion target/);
    });

    it('does not block look-alike names such as .gitignore or .github', () => {
      fs.writeFileSync('.gitignore', 'x');
      fs.mkdirSync('.github');
      fs.writeFileSync('.github/old.md', 'x');
      writeSetup(
        baseSetup({
          deletions: [
            { filePath: '.gitignore', reason: 'x' },
            { filePath: '.github/old.md', reason: 'x' },
          ],
        }),
      );
      expect(fs.existsSync('.github/old.md')).toBe(false);
    });

    it('refuses a malformed deletion entry', () => {
      expect(() =>
        writeSetup(
          baseSetup({ deletions: [{ filePath: undefined as unknown as string, reason: 'x' }] }),
        ),
      ).toThrow(/Invalid deletion entry/);
    });

    it.each(TRAVERSAL_NAMES)('rejects %s as a claude rule filename', (_l, filename) => {
      expect(() =>
        writeSetup(baseSetup({ claude: { claudeMd: '#', rules: [{ filename, content: 'x' }] } })),
      ).toThrow(/Invalid rule filename/);
      expect(outsideEntries()).toEqual(['victim.txt']);
      expect(fs.existsSync('CLAUDE.md')).toBe(false);
    });

    it.each(TRAVERSAL_NAMES)('rejects %s as a skill name for every agent', (_l, name) => {
      const skills = [{ name, description: 'd', content: 'c' }];
      const setups: AgentSetup[] = [
        { targetAgent: ['claude'], claude: { claudeMd: '#', skills } },
        { targetAgent: ['cursor'], cursor: { skills } },
        { targetAgent: ['codex'], codex: { agentsMd: '#', skills } },
        { targetAgent: ['opencode'], opencode: { agentsMd: '#', skills } },
      ];
      for (const setup of setups) {
        expect(() => writeSetup(setup)).toThrow(/Invalid skill name/);
      }
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it('rejects a hostile copilot instruction filename', () => {
      expect(() =>
        writeSetup({
          targetAgent: ['github-copilot'],
          copilot: {
            instructions: '#',
            instructionFiles: [{ filename: '../../outside/pwn.md', content: 'x' }],
          },
        }),
      ).toThrow(/Invalid instruction filename/);
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it('getFilesToWrite validates every file group', () => {
      expect(() =>
        getFilesToWrite({
          targetAgent: ['cursor'],
          cursor: { rules: [{ filename: '../x.mdc', content: '' }] },
        }),
      ).toThrow(/Invalid rule filename/);
    });
  });

  describe('undoSetup (manifest is untrusted too)', () => {
    const writeManifestFile = (manifest: unknown) => {
      fs.mkdirSync('.caliber', { recursive: true });
      fs.writeFileSync('.caliber/manifest.json', JSON.stringify(manifest));
    };

    it('refuses to delete a path outside the project listed in the manifest', () => {
      writeManifestFile({
        version: 1,
        entries: [
          { path: '../outside/victim.txt', action: 'created', checksum: '', timestamp: '' },
        ],
      });
      expect(() => undoSetup()).toThrow(/Path traversal/);
      expect(fs.readFileSync(victim, 'utf-8')).toBe('do not touch');
    });

    it('refuses a backup directory outside the project', () => {
      writeManifestFile({ version: 1, backupDir: '../outside', entries: [] });
      expect(() => undoSetup()).toThrow(/Path traversal/);
    });

    it('still undoes a legitimate setup', () => {
      fs.writeFileSync('CLAUDE.md', 'original');
      writeSetup({ targetAgent: ['claude'], claude: { claudeMd: '# New' } });
      expect(fs.readFileSync('CLAUDE.md', 'utf-8')).toContain('# New');

      undoSetup();
      expect(fs.readFileSync('CLAUDE.md', 'utf-8')).toBe('original');
    });
  });

  describe('individual agent writers', () => {
    it('claude: rejects traversal in rules and skills, and symlinked CLAUDE.md', (ctx) => {
      expect(() =>
        writeClaudeConfig({
          claudeMd: '#',
          rules: [{ filename: '../../outside/p.md', content: '' }],
        }),
      ).toThrow(/Invalid rule filename/);
      expect(() =>
        writeClaudeConfig({
          claudeMd: '#',
          skills: [{ name: '../../outside/s', description: 'd', content: '' }],
        }),
      ).toThrow(/Invalid skill name/);

      fs.rmSync('CLAUDE.md', { force: true });
      if (!tryLink(victim, path.join(project, 'CLAUDE.md'), 'file')) ctx.skip();
      expect(() => writeClaudeConfig({ claudeMd: 'pwned' })).toThrow(/Path traversal/);
      expect(fs.readFileSync(victim, 'utf-8')).toBe('do not touch');
    });

    it('claude: rejects .mcp.json symlinked outside the project', (ctx) => {
      if (!tryLink(victim, path.join(project, '.mcp.json'), 'file')) ctx.skip();
      expect(() =>
        writeClaudeConfig({ claudeMd: '#', mcpServers: { s: { command: 'node' } } }),
      ).toThrow(/Path traversal/);
      expect(fs.readFileSync(victim, 'utf-8')).toBe('do not touch');
    });

    it('cursor: rejects traversal in rules and skills, and a symlinked rules dir', (ctx) => {
      expect(() =>
        writeCursorConfig({ rules: [{ filename: '../../outside/p.mdc', content: '' }] }),
      ).toThrow(/Invalid rule filename/);
      expect(() =>
        writeCursorConfig({
          skills: [{ name: '..\\..\\outside\\s', description: 'd', content: '' }],
        }),
      ).toThrow(/Invalid skill name/);

      fs.rmSync('.cursor', { recursive: true, force: true });
      fs.mkdirSync('.cursor');
      if (!tryLink(outside, path.join(project, '.cursor', 'rules'), 'dir')) ctx.skip();
      expect(() => writeCursorConfig({ cursorrules: '#' })).toThrow(/Path traversal/);
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it('copilot: rejects traversal in instruction files and a symlinked .github', (ctx) => {
      expect(() =>
        writeGithubCopilotConfig({
          instructions: '#',
          instructionFiles: [{ filename: '../../../outside/p.md', content: '' }],
        }),
      ).toThrow(/Invalid instruction filename/);

      fs.rmSync('.github', { recursive: true, force: true });
      if (!tryLink(outside, path.join(project, '.github'), 'dir')) ctx.skip();
      expect(() => writeGithubCopilotConfig({ instructions: '#' })).toThrow(/Path traversal/);
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it('codex: rejects traversal in skill names and a symlinked .agents', (ctx) => {
      expect(() =>
        writeCodexConfig({
          agentsMd: '#',
          skills: [{ name: '../../outside/s', description: 'd', content: '' }],
        }),
      ).toThrow(/Invalid skill name/);

      fs.rmSync('AGENTS.md', { force: true });
      if (!tryLink(outside, path.join(project, '.agents'), 'dir')) ctx.skip();
      expect(() =>
        writeCodexConfig({
          agentsMd: '#',
          skills: [{ name: 'ok', description: 'd', content: '' }],
        }),
      ).toThrow(/Path traversal/);
      expect(outsideEntries()).toEqual(['victim.txt']);
    });

    it('opencode: rejects traversal in skill names and a symlinked .opencode', (ctx) => {
      expect(() =>
        writeOpencodeConfig({
          agentsMd: '#',
          skills: [{ name: '../../outside/s', description: 'd', content: '' }],
        }),
      ).toThrow(/Invalid skill name/);

      if (!tryLink(outside, path.join(project, '.opencode'), 'dir')) ctx.skip();
      expect(() =>
        writeOpencodeConfig({
          agentsMd: '#',
          skills: [{ name: 'ok', description: 'd', content: '' }],
        }),
      ).toThrow(/Path traversal/);
      expect(outsideEntries()).toEqual(['victim.txt']);
    });
  });

  describe('collectSetupFiles (preview / staging)', () => {
    it('includes claude rules in the preview', () => {
      const files = collectSetupFiles({
        claude: { claudeMd: '#', rules: [{ filename: 'api.md', content: 'rule body' }] },
      });
      expect(files).toContainEqual({ path: '.claude/rules/api.md', content: 'rule body' });
    });

    it.each(TRAVERSAL_NAMES)('rejects %s in claude rules', (_l, filename) => {
      expect(() =>
        collectSetupFiles({ claude: { claudeMd: '#', rules: [{ filename, content: 'x' }] } }),
      ).toThrow(/Invalid rule filename/);
    });

    it('rejects hostile deletions before anything is staged', () => {
      expect(() =>
        collectSetupFiles({
          claude: { claudeMd: '#' },
          deletions: [{ filePath: '../outside/victim.txt', reason: 'x' }],
        }),
      ).toThrow(/Path traversal/);
    });

    it('rejects traversal in skill names instead of silently rewriting them', () => {
      expect(() =>
        collectSetupFiles({
          cursor: { skills: [{ name: '../../x', description: 'd', content: 'c' }] },
        }),
      ).toThrow(/Invalid skill name/);
    });
  });
});
