/**
 * `pool:check --claim-batch slug1,slug2,...` (coordinator, before launching several builders at once).
 * Launch pacing is applied once per batch (the batch is one launch), then each slug is claimed on its own,
 * so a refused slug (11 shared file held, 12 sim slot, 13 ghost, ...) never drops the others.
 * Builders then skip their own claim. Pure: the per-slug claim and the pacing check are injected.
 */
export interface BatchVerdict { code: number; reason?: string }
export interface BatchResult { slug: string; code: number; reason?: string }
export interface BatchOutcome { code: number; results: BatchResult[] }

/** Comma list to unique, non-empty slugs in order. */
export function parseBatchSlugs(csv: string | undefined): string[] {
  const out: string[] = [];
  for (const s of (csv ?? '').split(',').map((x) => x.trim())) if (s !== '' && !s.startsWith('--') && !out.includes(s)) out.push(s);
  return out;
}

/**
 * Pacing is checked once: when it refuses, nothing is claimed and every slug carries that code.
 * Otherwise every slug is claimed independently; the batch code is 0 when all were recorded, else the first refusal's code.
 * An empty batch is a no-op (code 0).
 */
export function runClaimBatch(slugs: readonly string[], claimOne: (slug: string) => BatchVerdict, pacing: () => BatchVerdict): BatchOutcome {
  if (slugs.length === 0) return { code: 0, results: [] };
  const pv = pacing();
  if (pv.code !== 0) return { code: pv.code, results: slugs.map((slug) => ({ slug, code: pv.code, reason: pv.reason })) };
  const results = slugs.map((slug) => {
    const v = claimOne(slug);
    return { slug, code: v.code, reason: v.reason };
  });
  return { code: results.find((r) => r.code !== 0)?.code ?? 0, results };
}
