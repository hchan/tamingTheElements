/**
 * Plain fast-forward push of one commit to main (same shape as `PUSH_ARGS`, with the tested sha instead of HEAD). Throws unless the
 * sha is full hex (40 or 64): `:main` would delete origin/main and `main:main` would push untested local commits.
 * Lives apart from nightly-push.ts so pusher.ts needs no import of it (no cycle); nightly-push.ts re-exports it.
 */
export function pushArgsFor(sha: string): readonly string[] {
  if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha)) throw new Error('pushArgsFor: refusing a sha that is not 40 or 64 hex characters');
  return ['push', 'origin', `${sha}:main`];
}
