import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { assertPathWithinDir, assertSafeFilename } from '../sanitize.js';
import { tryLink } from '../../test/fs-helpers.js';

describe('assertSafeFilename', () => {
  it.each([
    'SKILL.md',
    'api-conventions.md',
    'rule_name.mdc',
    'my skill',
    '.hidden',
    'a.b.c',
    'é.md',
  ])('accepts %j', (name) => {
    expect(assertSafeFilename(name)).toBe(name);
  });

  it.each([
    ['empty string', ''],
    ['dot', '.'],
    ['dot-dot', '..'],
    ['dots only', '...'],
    ['dot-dot with trailing space (Windows strips it)', '.. '],
    ['parent traversal', '../evil.md'],
    ['deep traversal', '../../../etc/passwd'],
    ['backslash traversal', '..\\..\\evil.md'],
    ['forward slash', 'a/b.md'],
    ['backslash', 'a\\b.md'],
    ['absolute POSIX path', '/etc/passwd'],
    ['absolute Windows path', 'C:\\Windows\\win.ini'],
    ['drive-relative path', 'C:evil.md'],
    ['NTFS alternate data stream', 'file.md:stream'],
    ['null byte', 'evil\0.md'],
    ['newline', 'evil\n.md'],
    ['control character', 'evil\u0007.md'],
    ['trailing dot', 'evil.'],
    ['trailing space', 'evil '],
    ['reserved device name', 'nul'],
    ['reserved device name with extension', 'CON.md'],
    ['numbered device name', 'com1.txt'],
    ['wildcard', 'ev*l.md'],
    ['over-long name', 'a'.repeat(256)],
  ])('rejects %s', (_label, name) => {
    expect(() => assertSafeFilename(name)).toThrow(/Invalid filename/);
  });

  it.each([undefined, null, 42, {}, ['a']])('rejects non-string %j', (value) => {
    expect(() => assertSafeFilename(value)).toThrow(/Invalid filename/);
  });

  it('names the field in the error', () => {
    expect(() => assertSafeFilename('../x', 'skill name')).toThrow(/Invalid skill name/);
  });
});

describe('assertPathWithinDir', () => {
  let root: string;
  let base: string;
  let outside: string;

  beforeEach(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'caliber-contain-')));
    base = path.join(root, 'project');
    outside = path.join(root, 'outside');
    fs.mkdirSync(base);
    fs.mkdirSync(outside);
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('allows existing and not-yet-existing paths inside the base', () => {
    fs.mkdirSync(path.join(base, '.claude'));
    expect(() => assertPathWithinDir('.claude/rules/new.md', base)).not.toThrow();
    expect(() => assertPathWithinDir('CLAUDE.md', base)).not.toThrow();
    expect(() => assertPathWithinDir('a/b/c/d/e.md', base)).not.toThrow();
    expect(() => assertPathWithinDir(path.join(base, 'abs-inside.md'), base)).not.toThrow();
  });

  it('allows a base that is reached through a symlink', () => {
    const alias = path.join(root, 'alias');
    if (!tryLink(base, alias, 'dir')) return;
    expect(() => assertPathWithinDir('CLAUDE.md', alias)).not.toThrow();
    expect(() => assertPathWithinDir('new/dir/file.md', alias)).not.toThrow();
  });

  it.each([
    ['parent traversal', '../outside/pwn.md'],
    ['deep traversal', '../../../../../../etc/passwd'],
    ['traversal hidden behind a real directory', 'sub/../../outside/pwn.md'],
    ['absolute path outside', path.join('__ROOT__', 'outside', 'pwn.md')],
  ])('rejects %s', (_label, target) => {
    expect(() => assertPathWithinDir(target.replace('__ROOT__', root), base)).toThrow(
      /Path traversal/,
    );
  });

  // On POSIX a backslash is an ordinary filename character, not a separator.
  it.runIf(process.platform === 'win32')('rejects backslash traversal on Windows', () => {
    expect(() => assertPathWithinDir('..\\outside\\pwn.md', base)).toThrow(/Path traversal/);
  });

  it('rejects a sibling directory that merely shares the base prefix', () => {
    const evil = `${base}-evil`;
    fs.mkdirSync(evil);
    expect(() => assertPathWithinDir(path.join(evil, 'pwn.md'), base)).toThrow(/Path traversal/);
  });

  it('rejects null bytes', () => {
    expect(() => assertPathWithinDir('CLAUDE.md\0.png', base)).toThrow(/Path traversal/);
  });

  it('rejects a directory symlink that points outside, even for a new file beneath it', () => {
    if (!tryLink(outside, path.join(base, '.claude'), 'dir')) return;
    expect(() => assertPathWithinDir('.claude/rules/pwn.md', base)).toThrow(/Path traversal/);
    expect(() => assertPathWithinDir('.claude', base)).toThrow(/Path traversal/);
  });

  it('rejects a file symlink that points outside', (ctx) => {
    const victim = path.join(outside, 'victim.txt');
    fs.writeFileSync(victim, 'secret');
    if (!tryLink(victim, path.join(base, 'CLAUDE.md'), 'file')) ctx.skip();
    expect(() => assertPathWithinDir('CLAUDE.md', base)).toThrow(/Path traversal/);
  });

  it('rejects a dangling symlink whose target is outside (writing through it creates the target)', (ctx) => {
    const missing = path.join(outside, 'not-created-yet.md');
    if (!tryLink(missing, path.join(base, 'AGENTS.md'), 'file')) ctx.skip();
    expect(fs.existsSync(missing)).toBe(false);
    expect(() => assertPathWithinDir('AGENTS.md', base)).toThrow(/Path traversal/);
  });

  it('rejects chained symlinks that end outside', () => {
    const hop = path.join(base, 'hop');
    if (!tryLink(outside, hop, 'dir')) return;
    const hop2 = path.join(base, 'hop2');
    if (!tryLink(hop, hop2, 'dir')) return;
    expect(() => assertPathWithinDir('hop2/pwn.md', base)).toThrow(/Path traversal/);
  });

  it('allows a symlink that stays inside the base', () => {
    fs.mkdirSync(path.join(base, '.agents'));
    if (!tryLink(path.join(base, '.agents'), path.join(base, '.claude'), 'dir')) return;
    expect(() => assertPathWithinDir('.claude/skills/x/SKILL.md', base)).not.toThrow();
  });

  it('works when the base itself does not exist', () => {
    expect(() => assertPathWithinDir('a/b.md', path.join(root, 'missing-base'))).not.toThrow();
    expect(() => assertPathWithinDir('../x.md', path.join(root, 'missing-base'))).toThrow(
      /Path traversal/,
    );
  });
});
