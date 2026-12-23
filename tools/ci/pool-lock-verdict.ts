/** Pure claim/lock verdict logic of pool:check (no I/O): shared-file and sim-slot locks, file-glob overlap, sim-path classification. Split from pool-check.ts. */

export const EXIT_SHARED_BUSY = 11;
export const EXIT_SIM_BUSY = 12;
export const CLAIM_STALE_MS = 6 * 3600_000;
/** Wall-clock limit for the single sim claim; past it coord:show flags the claim and exit 12 says so. */
export const SIM_CLAIM_MAX_MS = 2 * 3600_000;
export const claimAgeText = (ms: number): string => `${String(Math.floor(ms / 3600_000))}h${String(Math.floor(ms / 60_000) % 60).padStart(2, '0')}m`;
/** Files only one builder may edit at a time. */
export const SHARED_FILES: readonly string[] = [
  'package.json', 'pnpm-lock.yaml', 'src/core/index.ts', 'docs/REPO-MAP.md', 'docs/TESTING.md', 'ideas/README.md',
  'tools/ci/offload-routes.json', 'tools/ci/known-red.json', 'src/game/assets/manifest.generated.json',
];
const SIM_RE = [/^src\/core\//, /^tests\/fixtures\/(replays|balance)\//, /(golden|baseline)/i, /(^|\/)version\.ts$/];

export interface Claim { slug: string; worktree: string; since: number; key?: string }
/** `dark`: a flag-off sim slice (`--sim dark`): no sim slot, claim key sim-dark:<slug>; mq-add refuses it when it touches goldens, balance baselines or SIM_VERSION. */
export interface Brief { slug: string; files: string[]; shared: string[]; sim: boolean; dark?: boolean }

export const isSimBrief = (b: { files: readonly string[]; sim: boolean; dark?: boolean }): boolean => !b.dark && (b.sim || b.files.some((f) => SIM_RE.some((r) => r.test(f.replace(/^\.\//, '')))));

/** Claim key of a dark sim slice (never blocks anyone: lockVerdict reads only neededKeys). */
export const simDarkKey = (slug: string): string => `sim-dark:${slug}`;


/** Keys a brief needs: its shared files (explicit plus any SHARED_FILES in `files`) and `sim`. */
export function neededKeys(b: Brief): string[] {
  const shared = new Set([...b.shared, ...b.files.filter((f) => SHARED_FILES.includes(f))]);
  return [...shared, ...(isSimBrief(b) ? ['sim'] : [])];
}

/** Pure: exit code for the lock rules (0 free, 11 shared busy, 12 sim busy). Own claims never block. */
export function lockVerdict(b: Brief, claims: ReadonlyMap<string, Claim>, now?: number): { code: number; busy?: string } {
  let busy: string | undefined;
  for (const k of neededKeys(b)) {
    const c = claims.get(k);
    if (!c || c.slug === b.slug) continue;
    if (k === 'sim') {
      const age = now === undefined ? undefined : now - c.since;
      const tail = age === undefined ? '' : ` for ${claimAgeText(age)}${age > SIM_CLAIM_MAX_MS ? ` (over the ${claimAgeText(SIM_CLAIM_MAX_MS)} limit)` : ''}`;
      return { code: EXIT_SIM_BUSY, busy: `sim slot held by ${c.slug}${tail}` };
    }
    busy ??= `shared file ${k} held by ${c.slug}`;
  }
  return busy ? { code: EXIT_SHARED_BUSY, busy } : { code: 0 };
}

const normFile = (f: string): string => f.replace(/^\.\//, '');

const hasGlob = (f: string): boolean => /[*?]/.test(f);
const globRe = (g: string): RegExp => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '@@GS@@').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/@@GS@@/g, '(?:.*/)?')}$`);
const literalPrefix = (g: string): string => g.slice(0, g.search(/[*?]/));
/** Pure: do two file paths or globs (`*`, `**`, `?`) cover a common path? Glob pairs are compared by literal prefix (conservative). */
export function filesOverlap(a: string, b: string): boolean {
  const x = normFile(a);
  const y = normFile(b);
  if (x === y) return true;
  if (!hasGlob(x) && !hasGlob(y)) return false;
  if (hasGlob(x) && globRe(x).test(y)) return true;
  if (hasGlob(y) && globRe(y).test(x)) return true;
  if (hasGlob(x) && hasGlob(y)) { const px = literalPrefix(x); const py = literalPrefix(y); return px.startsWith(py) || py.startsWith(px); }
  return false;
}

/** Pure: one line per other live claim whose recorded files/globs overlap `b.files` (exit 23); empty without --files. A holder whose branch is already in the merge queue (`queued`) is done and is skipped; shared files and the sim slot stay held until it lands. */
export function overlapHolders(b: Brief, others: readonly { slug: string; files: readonly string[]; since: number }[], now: number, queued: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = [];
  for (const o of others) {
    if (o.slug === b.slug || queued.has(o.slug) || now - o.since > CLAIM_STALE_MS) continue;
    const hit = b.files.filter((f) => o.files.some((g) => filesOverlap(f, g)));
    if (hit.length) out.push(`files overlap with running claim ${o.slug}: ${hit.map(normFile).join(', ')}`);
  }
  return out;
}

/** Listed files that make a brief a sim brief; with an explicit `--sim no` they are a contradiction (exit 16). */
export const simNoViolations = (b: { files: readonly string[] }): string[] => b.files.filter((f) => SIM_RE.some((r) => r.test(f.replace(/^\.\//, ''))));
