/** Claim-file I/O of pool:check (<git common dir>/tte-locks/claims and briefs): read, write, release. Split from pool-check.ts; verdicts live in pool-lock-verdict.ts. */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { splitStaleClaims, type StaleClaimProbe } from './pool-check-next';
import { pidsInside, scanProcCwds, type ProcCwd } from './pool-live-builders';
import { CLAIM_STALE_MS, SHARED_FILES, neededKeys, simDarkKey, type Brief, type Claim } from './pool-lock-verdict';

const claimName = (key: string): string => key.replace(/[^\w.-]/g, '_');
const claimsDir = (root: string): string => join(root, 'claims');
const briefsDir = (root: string): string => join(root, 'briefs');

const warnedCorrupt = new Set<string>();
/** A corrupt claim file counts as HELD (safe direction): key from the file name when it names a shared file or `sim`, since from the file mtime. */
function corruptClaim(file: string, mtimeMs: number): Claim & { key: string } {
  const base = file.replace(/\.json$/, '');
  const key = [...SHARED_FILES, 'sim'].find((k) => claimName(k) === base) ?? base;
  return { key, slug: `corrupt:${base}`, worktree: '', since: mtimeMs };
}

export function readClaims(root: string, now: number): Map<string, Claim> {
  const out = new Map<string, Claim>();
  const dir = claimsDir(root);
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    let c: (Claim & { key: string }) | undefined;
    try {
      const parsed = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Partial<Claim>;
      if (typeof parsed.key === 'string' && typeof parsed.slug === 'string' && Number.isFinite(parsed.since)) c = parsed as Claim & { key: string };
    } catch { /* corrupt: handled below */ }
    if (!c) {
      if (!warnedCorrupt.has(f)) { warnedCorrupt.add(f); console.error(`pool-check: corrupt claim file ${f} in ${dir}; treating it as held`); }
      c = corruptClaim(f, statSync(join(dir, f)).mtimeMs);
    }
    if (now - c.since <= CLAIM_STALE_MS) out.set(c.key, c);
    else rmSync(join(dir, f), { force: true });
  }
  return out;
}

/** File lists of the claims written by `writeClaims` (one record per slug, kept apart from the lock keys). */
export function readBriefFiles(root: string): { slug: string; files: string[]; since: number }[] {
  const dir = briefsDir(root);
  if (!existsSync(dir)) return [];
  const out: { slug: string; files: string[]; since: number }[] = [];
  for (const f of readdirSync(dir)) {
    try {
      const r = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Partial<{ slug: unknown; files: unknown; since: unknown }> | null;
      if (r && typeof r.slug === 'string' && Array.isArray(r.files) && r.files.every((x) => typeof x === 'string') && typeof r.since === 'number' && Number.isFinite(r.since)) {
        out.push({ slug: r.slug, files: r.files as string[], since: r.since });
      }
    } catch { /* ignore */ }
  }
  return out;
}

export function writeClaims(root: string, b: Brief, worktree: string, now: number): void {
  mkdirSync(claimsDir(root), { recursive: true });
  if (b.files.length) {
    mkdirSync(briefsDir(root), { recursive: true });
    writeFileSync(join(briefsDir(root), `${claimName(b.slug)}.json`), JSON.stringify({ slug: b.slug, files: b.files, since: now }));
  }
  // Every claim records the slug itself (key `slug:<slug>`): it never blocks anyone, but --next and coord:show see the builder.
  for (const k of [`slug:${b.slug}`, ...(b.dark ? [simDarkKey(b.slug)] : []), ...neededKeys(b)]) {
    writeFileSync(join(claimsDir(root), `${claimName(k)}.json`), JSON.stringify({ key: k, slug: b.slug, worktree, since: now }));
  }
}

/** Releases every claim held by `slug` (a branch name with a `wt-` prefix matches too). Used by merge:queue. */
export function releaseClaims(root: string, slug: string): number {
  const dir = claimsDir(root);
  let n = 0;
  rmSync(join(briefsDir(root), `${claimName(slug.replace(/^wt-/, ''))}.json`), { force: true });
  if (!existsSync(dir)) return n;
  for (const f of readdirSync(dir)) {
    try {
      const c = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Claim;
      if (c.slug === slug || `wt-${c.slug}` === slug) { rmSync(join(dir, f), { force: true }); n++; }
    } catch { /* ignore */ }
  }
  return n;
}

/** Drops claims whose slug already merged to main (`isMerged`), so they stop holding shared files or the sim slot. Returns the slugs released.
 * With `successor(slug)` naming the next slice of the same chain, the sim claim is handed to that slice (re-slugged, `since` kept) and the rest released. */
export function releaseMergedClaims(root: string, isMerged: (slug: string) => boolean, now: number = Date.now(), successor?: (slug: string) => string | undefined): string[] {
  const out: string[] = [];
  for (const slug of new Set([...readClaims(root, now).values()].map((c) => c.slug))) {
    if (!isMerged(slug)) continue;
    const next = successor?.(slug);
    const sim = next === undefined ? undefined : readClaims(root, now).get('sim');
    releaseClaims(root, slug);
    if (next !== undefined && sim?.slug === slug) writeFileSync(join(claimsDir(root), `${claimName('sim')}.json`), JSON.stringify({ key: 'sim', slug: next, worktree: '', since: sim.since }));
    out.push(slug);
  }
  return out;
}

/** The on-disk probe of `splitStaleClaims`, one per pass: one process scan serves every worktree (made only if a clean merged one needs it). */
export const staleProbe = (common: string, gitRaw: (a: string[]) => string, scan: () => ProcCwd[] | undefined = scanProcCwds): StaleClaimProbe => {
  let scanned: { procs: ProcCwd[] | undefined } | undefined;
  const used = new Map<string, boolean>();
  const probeUse = (wt: string): boolean => {
    try {
      // Untracked files are asked for by name: a `status.showUntrackedFiles=no` config must not hide them.
      if (gitRaw(['--no-optional-locks', '-C', wt, 'status', '--porcelain', '--untracked-files=normal']).trim() !== '') return true;
      scanned ??= { procs: scan() };
      return scanned.procs === undefined || pidsInside(wt, scanned.procs).length > 0;
    } catch { return true; } // a failed probe never drops a claim
  };
  return {
    exists: existsSync,
    mainCheckout: resolve(common, '..'),
    hasIdea: (slug, wt) => {
      if (!slug) return true;
      const rel = ['brainstorm', 'in-progress', 'done'].map((d) => `ideas/${d}/${slug}.md`);
      if (rel.some((r) => existsSync(join(wt, r)))) return true;
      try {
        const files = (b: string): string[] => gitRaw(['ls-tree', '--name-only', b, 'ideas/brainstorm/', 'ideas/in-progress/', 'ideas/done/']).split('\n');
        const refs = ['main', ...gitRaw(['for-each-ref', '--format=%(refname:short)', 'refs/heads']).split('\n').filter(Boolean)];
        return refs.some((b) => files(b).some((f) => rel.includes(f)));
      } catch { return true; } // fail open: an unreadable git never releases a claim
    },
    mergedIntoMain: (wt) => { try { gitRaw(['-C', wt, 'merge-base', '--is-ancestor', 'HEAD', 'main']); return true; } catch { return false; } },
    inUse: (wt) => { const u = used.get(wt) ?? probeUse(wt); used.set(wt, u); return u; },
  };
};

/** Removes the claims `splitStaleClaims` calls stale (same rules); returns one `released stale claim <slug>: <reason>` line each. */
export function releaseStaleClaims(root: string, probe: StaleClaimProbe, now: number = Date.now()): string[] {
  const { stale } = splitStaleClaims(readClaims(root, now), probe, now);
  return stale.map((s) => { releaseClaims(root, s.slug); return `released stale claim ${s.slug}: ${s.reason}`; });
}
