/**
 * Frozen paths for `pool:check --next`: an idea whose front matter `files:` or body names one is not a candidate
 * (`blocked <slug>: frozen (<path>)`). Today: merge-queue* and nightly-push*, frozen until after the 02:00 push.
 * Lift the freeze with `TTE_FROZEN_OFF=1` or by emptying FROZEN_PREFIXES.
 */
export const FROZEN_PREFIXES: readonly string[] = ['tools/ci/merge-queue', 'tools/ci/nightly-push'];

/** First frozen path named in the text (the whole token, e.g. `tools/ci/nightly-push.ts`), or undefined (always when the freeze is off). */
export function frozenPath(text: string, env: NodeJS.ProcessEnv = process.env, prefixes: readonly string[] = FROZEN_PREFIXES): string | undefined {
  if (env.TTE_FROZEN_OFF === '1') return undefined;
  for (const p of prefixes) {
    const esc = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // full path, or the bare file name (`nightly-push.ts`) as prose often writes it
    const bare = esc.replace('tools/ci/', '');
    const m = new RegExp(`(?:${esc}[\\w./-]*|(?<![\\w/-])${bare}[\\w-]*\\.ts\\b)`).exec(text);
    if (m) return m[0].replace(/[.,;:]+$/, '');
  }
  return undefined;
}
