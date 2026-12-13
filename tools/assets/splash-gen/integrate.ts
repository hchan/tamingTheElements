// Integrate art-director-approved splash backdrops into public/assets/img/splash (WP splash-backdrops-integrate).
// Run: pnpm exec tsx tools/assets/splash-gen/integrate.ts <approval.json> [<dir with the approved PNGs>]
// The PNG dir defaults to <approval.json dir>/out. Refuses to run without an approval.json (art-autonomy rule 1).
// Slots without an approved element are simply absent from splash.json; consumers fall back to the neutral art.
// The legacy-driven src/game/assets/manifest.generated.json is NOT touched: it is generated from the legacy tree
// (extract-legacy-manifest.ts, entry counts pinned by tests), and repo-made art (menu/, hud/) is loaded straight from public/.
import { execFileSync } from 'node:child_process';
import * as nodeFs from 'node:fs';
import { existsSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { repoRoot } from '../../repo-root';
import { writeAtomic, type AtomicFs } from '../write-atomic';

const SPLASH_SLOTS = ['plate', 'team', 'vs', 'win', 'lose', 'hero', 'help', 'intro', 'online', 'settings', 'credits', 'loading'] as const;
const SPLASH_ELEMENTS = ['fire', 'water', 'earth', 'air'] as const;
export type SplashIndex = Record<string, Record<string, string>>;
export interface SplashJob { key: string; slot: string; element: string; src: string; url: string; width: number; height: number; options?: Record<string, unknown> }

const root = repoRoot;
const OUT_URL_DIR = 'img/splash';

/** Parse an approval.json (format: {"bd_<slot>_<element>": {approved, reviewer, beats_shipped}}) into conversion jobs; throws on anything unapproved or malformed. */
export function planJobs(approval: unknown, pngDir: string, exists: (p: string) => boolean = existsSync): SplashJob[] {
  if (typeof approval !== 'object' || approval === null || Array.isArray(approval)) throw new Error('approval.json must be an object');
  const jobs: SplashJob[] = [];
  for (const [key, v] of Object.entries(approval as Record<string, unknown>)) {
    const m = /^bd_([a-z]+)_([a-z]+)$/.exec(key);
    const slot = m?.[1] ?? '';
    const element = m?.[2] ?? '';
    if (!(SPLASH_SLOTS as readonly string[]).includes(slot) || !(SPLASH_ELEMENTS as readonly string[]).includes(element)) {
      throw new Error(`unsupported approval key "${key}" (want bd_<slot>_<element>)`);
    }
    const e = v as { approved?: unknown; reviewer?: unknown; beats_shipped?: unknown; darken?: unknown; heal?: unknown };
    if (typeof e?.approved !== 'string' || e.reviewer !== 'art-director' || e.beats_shipped !== true) {
      throw new Error(`"${key}" is not an art-director approval with beats_shipped`);
    }
    const f = /^(bd_[a-z]+_[a-z]+)_(?:r\d+[a-z]?|i2i\d*|t2i)_\d+(?:_d[0-9.]+)?_(\d+)x(\d+)\.png$/.exec(e.approved)
      ?? /^splash_([a-z]+_[a-z]+)(?:_[a-z])?_\d+_(\d+)x(\d+)\.png$/.exec(e.approved)?.map((x, i) => (i === 1 ? `bd_${x.replace(/^pause_/, 'settings_')}` : x));
    if (f === undefined || f === null || f[1] !== key) throw new Error(`"${key}": approved file "${e.approved}" does not match the naming scheme`);
    const src = resolve(pngDir, basename(e.approved));
    if (!exists(src)) throw new Error(`"${key}": ${src} not found`);
    const options: Record<string, unknown> = {};
    if (e.darken !== undefined) options.darken = e.darken;
    if (e.heal !== undefined) options.heal = e.heal;
    jobs.push({ key, slot, element, src, url: `${OUT_URL_DIR}/${slot}-${element}.webp`, width: Number(f[2]), height: Number(f[3]), ...(Object.keys(options).length > 0 ? { options } : {}) });
  }
  if (jobs.length === 0) throw new Error('approval.json has no entries');
  return jobs;
}

/** Merge jobs into the slot -> element -> url index (kept sorted so reruns and later approval batches stay byte-stable). */
export function mergeIndex(prev: SplashIndex, jobs: readonly SplashJob[]): SplashIndex {
  const out: SplashIndex = {};
  for (const [s, els] of Object.entries(prev)) out[s] = { ...els };
  for (const j of jobs) (out[j.slot] ??= {})[j.element] = j.url;
  const sorted: SplashIndex = {};
  for (const s of Object.keys(out).sort()) {
    const els = out[s] ?? {};
    sorted[s] = Object.fromEntries(Object.keys(els).sort().map((e) => [e, els[e] ?? '']));
  }
  return sorted;
}

const USAGE = 'usage: integrate.ts <approval.json> [pngDir]; approval.json is required (art-autonomy rule 1)';

export interface IntegrateDeps {
  fs: AtomicFs & Pick<typeof nodeFs, 'mkdirSync' | 'existsSync' | 'readFileSync'>;
  /** Converts `src` to a webp at `dst` (default: convert.py). */
  convert: (job: SplashJob, dst: string) => void;
  outRoot: string;
  log: (line: string) => void;
}

const realDeps = (): IntegrateDeps => ({
  fs: nodeFs,
  convert: (j, dst) => {
    execFileSync('python3', ['-I', resolve(import.meta.dirname, 'convert.py'), j.src, dst, String(j.width), String(j.height), ...(j.options ? [JSON.stringify(j.options)] : [])]);
  },
  outRoot: resolve(root, 'public/assets'),
  log: (l) => { console.log(l); },
});

/** CLI entry. Returns the exit code: 2 for bad argv (nothing written). Every image is written atomically, splash.json last. */
export function main(argv: readonly string[], deps: IntegrateDeps = realDeps()): number {
  const bad = argv.find((a) => a.startsWith('-'));
  if (bad !== undefined || argv.length < 1 || argv.length > 2) {
    console.error(`${bad !== undefined ? `unknown option ${bad}\n` : ''}${USAGE}`);
    return 2;
  }
  const [approvalPath = '', pngArg] = argv;
  if (!deps.fs.existsSync(approvalPath)) {
    console.error(USAGE);
    return 2;
  }
  const pngDir = resolve(pngArg ?? resolve(dirname(approvalPath), 'out'));
  const jobs = planJobs(JSON.parse(deps.fs.readFileSync(approvalPath, 'utf8') as string) as unknown, pngDir, deps.fs.existsSync);
  const outDir = resolve(deps.outRoot, OUT_URL_DIR);
  deps.fs.mkdirSync(outDir, { recursive: true });
  for (const j of jobs) {
    const dst = resolve(deps.outRoot, j.url);
    const scratch = `${dst}.convert`;
    try {
      deps.convert(j, scratch);
      writeAtomic(dst, deps.fs.readFileSync(scratch), deps.fs);
    } finally {
      deps.fs.rmSync(scratch, { force: true });
    }
    deps.log(`${basename(j.src)} -> ${j.url}`);
  }
  const indexPath = resolve(outDir, 'splash.json');
  const prev = deps.fs.existsSync(indexPath) ? (JSON.parse(deps.fs.readFileSync(indexPath, 'utf8') as string) as SplashIndex) : {};
  writeAtomic(indexPath, `${JSON.stringify(mergeIndex(prev, jobs), null, 2)}\n`, deps.fs);
  return 0;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
