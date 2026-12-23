/**
 * `--next` accounting: one `hidden <slug>: <reason>` line for every brainstorm idea that is not shown and that no other output line names
 * (partitionNext hides were only counted, so such ideas vanished from the output). `why` holds the hide reason per slug; the fallback covers
 * ideas filtered earlier (status, claim, done twin).
 */
export function unlistedLines(slugs: readonly string[], lines: readonly string[], why: ReadonlyMap<string, string>, shown: ReadonlySet<string>): string[] {
  const named = new Set(lines.flatMap((l) => l.split(/[\s:,()]+/)));
  return slugs.filter((s) => !shown.has(s) && !named.has(s)).sort()
    .map((s) => `hidden ${s}: ${why.get(s) ?? 'filtered before --next (status, claim or done twin)'}`);
}

/**
 * Wiring for `--next`: every brainstorm idea gets a line (hidden ones were only counted in the `hidden N` summary before). `extra` holds other
 * printed lines or slugs (held-done line, gate-skipped slugs); ideas `partitionNext` kept but the PC probe hid are labelled pc-bound.
 */
export function everyIdeaLines(
  slugs: readonly string[], out: { candidates: string; blocked: readonly string[]; summary: readonly string[]; rest: readonly string[] }, extra: readonly string[],
  part: { shown: readonly { slug: string }[]; why: ReadonlyMap<string, string> }, pcShown: readonly { slug: string }[], pcState: string | undefined, preWhy: ReadonlyMap<string, string> = new Map(),
): string[] {
  const why = new Map([...preWhy, ...part.why]);
  const pcSlugs = new Set(pcShown.map((c) => c.slug));
  for (const c of part.shown) if (!pcSlugs.has(c.slug)) why.set(c.slug, `pc-bound (PC ${pcState ?? '?'})`);
  return unlistedLines(slugs, [...out.candidates.split('\n'), ...out.blocked, ...out.summary, ...out.rest, ...extra], why, pcSlugs);
}
