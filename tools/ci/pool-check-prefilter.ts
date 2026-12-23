/**
 * `pool:check --next` accounting for ideas dropped before `partitionNext` (launchableIdeas rules, ideaGate, done twins): one specific
 * reason each, so `--next` never prints the generic "filtered before --next" line for an idea the per-slug check calls launchable.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Claim } from './pool-lock-verdict';
import { BLOCKED_ON, DONE_STATUS, HELD_SLUG, HELD_STATUS, OWNER_BLOCKED, PLAN_SECTION, TOUCHES_SIM, type IdeaFile } from './pool-check-next';

/** The done slug `hasDoneTwin` matches (exact, or a whole-segment prefix of the idea slug with at least 3 segments; never a longer done slice); undefined when none. */
export function doneTwinOf(slug: string, done: ReadonlySet<string>): string | undefined {
  if (done.has(slug)) return slug;
  const a = slug.split('-');
  for (const d of [...done].sort()) {
    const b = d.split('-');
    if (b.length <= a.length && b.length >= 3 && a.slice(0, b.length).join('-') === d) return d;
  }
  return undefined;
}

/** Why `launchableIdeas` drops an idea (undefined = kept); mirrors its filter rule by rule (a test pins the agreement). */
export function launchableDrop(i: IdeaFile, taken: ReadonlySet<string>, claimedSlugs: ReadonlySet<string>, simHold = false): string | undefined {
  if (taken.has(i.slug)) return 'idea file already in in-progress/ or done/';
  if (DONE_STATUS.test(i.text)) return 'status: done';
  if (claimedSlugs.has(i.slug)) return 'claimed';
  if (HELD_SLUG.test(i.slug)) return 'owner-gated (roster24)';
  if (HELD_STATUS.test(i.text)) return 'status held/parked/blocked/owner-gated';
  if (OWNER_BLOCKED.test(i.text)) return 'blocked-by owner';
  if (PLAN_SECTION.test(i.text)) return 'has a ## Plan section (needs a builder brief)';
  if (BLOCKED_ON.test(i.text)) return 'needs PC/GPU/art/backend session';
  if (simHold && TOUCHES_SIM.test(i.text)) return 'sim hold';
  return undefined;
}

/** Reason per brainstorm idea that `classedCandidates` dropped (not in `kept`): launchableIdeas rule, ideaGate (`gate`), else a done twin (`twin`). */
export function preFilterWhy(
  top: string, kept: ReadonlySet<string>, claims: ReadonlyMap<string, Claim>,
  gate: (slug: string) => string | undefined, twin: (slug: string) => string | undefined,
): Map<string, string> {
  const dir = join(top, 'ideas/brainstorm');
  const names = (d: string): string[] => (existsSync(join(top, d)) ? readdirSync(join(top, d)).map((f) => f.replace(/\.md$/, '')) : []);
  const taken = new Set([...names('ideas/done'), ...names('ideas/in-progress')]);
  const claimed = new Set([...claims.values()].map((c) => c.slug));
  const out = new Map<string, string>();
  for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith('.md')) : []) {
    const slug = f.slice(0, -3);
    if (kept.has(slug)) continue;
    let text = '';
    try { text = readFileSync(join(dir, f), 'utf8'); } catch { continue; }
    const t = twin(slug);
    const why = launchableDrop({ slug, text }, taken, claimed) ?? gate(slug) ?? (t ? `done twin ${t} (slug prefix match; per-slug pool:check calls it launchable)` : undefined);
    if (why) out.set(slug, why);
  }
  return out;
}
