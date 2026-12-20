import fs from 'fs';

// Directory symlinks fall back to junctions on Windows (no privilege needed).
// File symlinks can still be refused there; callers skip the test when this returns false.
export function tryLink(target: string, linkPath: string, kind: 'dir' | 'file'): boolean {
  try {
    const type = kind === 'dir' ? (process.platform === 'win32' ? 'junction' : 'dir') : 'file';
    fs.symlinkSync(target, linkPath, type);
    return true;
  } catch {
    return false;
  }
}
