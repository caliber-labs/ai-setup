import { describe, it, expect } from 'vitest';
import { errorCodeOf, scrubErrorMessage } from '../scrub.js';

describe('scrubErrorMessage', () => {
  it('drops the path from a Node system error, keeping the code', () => {
    const msg =
      "ENOENT: no such file or directory, open '/Users/jane/acme-secret-project/CLAUDE.md'";
    expect(scrubErrorMessage(msg)).toBe('ENOENT');
  });

  it('drops model output appended after a label', () => {
    const msg =
      'No valid JSON object in LLM response: export const PRICING_V2 = { enterprise: 120 }';
    expect(scrubErrorMessage(msg)).toBe('No valid JSON object in LLM response');
  });

  it('drops upstream response bodies', () => {
    expect(scrubErrorMessage('Jev request failed (500): {"error":"user prompt was …"}')).toBe(
      'Jev request failed (500)',
    );
  });

  it('keeps only the first line', () => {
    expect(scrubErrorMessage('Model produced no output for 120s\nraw: function secret() {}')).toBe(
      'Model produced no output for 120s',
    );
  });

  it('redacts paths that appear before any label', () => {
    expect(scrubErrorMessage('Cannot open /home/jane/repo/a.ts for writing')).toBe(
      'Cannot open <path> for writing',
    );
    expect(scrubErrorMessage('Cannot open C:\\Users\\jane\\repo\\a.ts')).toBe('Cannot open <path>');
    expect(scrubErrorMessage('Path traversal detected in src/../../etc')).toBe(
      'Path traversal detected in <path>',
    );
  });

  it('redacts URLs and emails', () => {
    expect(
      scrubErrorMessage('Request to https://gateway.internal.acme.com/v1?key=x timed out'),
    ).toBe('Request to <url> timed out');
    expect(scrubErrorMessage('No seat for jane@acme.com')).toBe('No seat for <email>');
  });

  it('redacts secrets and long opaque tokens', () => {
    expect(scrubErrorMessage('Invalid key sk-ant-api03-abcdefghijklmnopqrstuvwxyz')).toBe(
      'Invalid key [REDACTED]',
    );
    const b64 = 'eyJwcml2YXRlX2tleSI6IkJFR0lOIFBSSVZBVEUgS0VZIn0';
    expect(scrubErrorMessage(`Bad credentials ${b64}`)).toBe('Bad credentials <redacted>');
  });

  it('leaves a plain message alone', () => {
    expect(scrubErrorMessage('Claude CLI exited with code 1')).toBe(
      'Claude CLI exited with code 1',
    );
  });

  it('caps length', () => {
    const scrubbed = scrubErrorMessage('word '.repeat(100));
    expect(scrubbed.length).toBeLessThanOrEqual(201);
    expect(scrubbed.endsWith('…')).toBe(true);
  });
});

describe('errorCodeOf', () => {
  it('returns Node system error codes', () => {
    const err = Object.assign(new Error('x'), { code: 'ENOENT' });
    expect(errorCodeOf(err)).toBe('ENOENT');
  });

  it('ignores codes that could carry data', () => {
    expect(errorCodeOf(Object.assign(new Error('x'), { code: '/Users/jane' }))).toBeUndefined();
    expect(errorCodeOf(Object.assign(new Error('x'), { code: 404 }))).toBeUndefined();
    expect(errorCodeOf(null)).toBeUndefined();
    expect(errorCodeOf('ENOENT')).toBeUndefined();
  });
});
