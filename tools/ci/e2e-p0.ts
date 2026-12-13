/**
 * P0 + @smoke e2e selection and budget (dry run only; nothing here launches a browser).
 *   corepack pnpm exec tsx tools/ci/e2e-p0.ts --dry-run
 * `p0Grep` builds one Playwright `--grep` for `@smoke` plus every spec file whose tier is P0 in `test-tiers.json`.
 */
import { loadTiers, type Tier, type TierData } from './test-tiers';
import { grepFor, listSpecs, loadDurations, type Durations } from './touched-specs';

export const BUDGET_SEC = 60 * 60;

/** Spec paths (relative to tests/e2e) whose per-file tier is in `tiers`. */
export function specsOfTiers(allSpecs: string[], data: TierData, tiers: Tier[] = ['P0']): string[] {
  return allSpecs.filter((s) => tiers.includes(data.files[s.split('/').pop() as string] ?? data.defaultTier)).sort();
}

/** One grep regex: `@smoke` plus the given files (the grep matches the full title, which starts with the spec path). */
export function p0Grep(files: string[]): string {
  return grepFor(files);
}

/** Seconds: the @smoke aggregate plus each file's recorded seconds (smoke tests inside those files count twice, so this errs high). */
export function estimateSec(files: string[], d: Durations): number {
  return d.smoke.sec + files.reduce((a, f) => a + (d.specs[f]?.sec ?? 0), 0);
}

export function testCount(files: string[], d: Durations): number {
  return d.smoke.tests + files.reduce((a, f) => a + (d.specs[f]?.tests ?? 0), 0);
}

function main(argv: string[]): number {
  if (argv.length !== 1 || argv[0] !== '--dry-run') {
    console.error('usage: tsx tools/ci/e2e-p0.ts --dry-run (only --dry-run is supported)');
    return 2;
  }
  const files = specsOfTiers(listSpecs(), loadTiers());
  const d = loadDurations();
  const sec = estimateSec(files, d);
  console.log(`grep: ${p0Grep(files)}`);
  console.log(`files (${files.length}): ${files.join(' ')}`);
  console.log(`tests: ${testCount(files, d)}`);
  console.log(`estimate: ${sec} s (${(sec / 60).toFixed(1)} min), ${sec <= BUDGET_SEC ? 'fits' : 'does NOT fit'} ${BUDGET_SEC / 60} min`);
  return 0;
}

if (process.argv[1]?.endsWith('e2e-p0.ts')) process.exit(main(process.argv.slice(2)));
