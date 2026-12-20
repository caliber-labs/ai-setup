// SHA-1 (40) and SHA-256 (64) object ids, plus the abbreviated forms git accepts (>= 7).
const GIT_SHA_PATTERN = /^[0-9a-f]{7,64}$/i;

export function isValidGitSha(value: unknown): value is string {
  return typeof value === 'string' && GIT_SHA_PATTERN.test(value);
}
