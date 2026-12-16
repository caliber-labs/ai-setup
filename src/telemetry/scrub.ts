import { sanitizeSecrets } from '../lib/sanitize.js';

const MAX_LENGTH = 200;

/**
 * Reduce an error message to what is safe to send as telemetry.
 *
 * Error messages put runtime data after a label: Node's
 * `ENOENT: no such file or directory, open '<path>'`, or our own
 * `No valid JSON object in LLM response: <model output>`. The label is what
 * groups errors; the data can be code, paths or credentials. So only the
 * label is kept, and anything path-, URL-, email- or secret-shaped left in it
 * is redacted. Deny by default: an unfamiliar message loses detail rather
 * than leaking it.
 */
export function scrubErrorMessage(message: string): string {
  const firstLine = message.split('\n', 1)[0];
  const labelEnd = firstLine.indexOf(': ');
  let text = labelEnd === -1 ? firstLine : firstLine.slice(0, labelEnd);

  text = sanitizeSecrets(text)
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '<url>')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '<email>')
    .replace(/[^\s'"`]*[\\/][^\s'"`]*/g, '<path>')
    .replace(/[A-Za-z0-9+=_-]{32,}/g, '<redacted>')
    .trim();

  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
}

/** Node system error codes (ENOENT, ETIMEDOUT, ...) group failures without any user data. */
export function errorCodeOf(err: unknown): string | undefined {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[A-Z][A-Z0-9_]{1,39}$/.test(code) ? code : undefined;
}
