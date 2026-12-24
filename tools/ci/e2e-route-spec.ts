/** Job spec of an e2e PC job (split out of e2e-route-remote.ts; env building in e2e-route-env.ts). */
import { LANES, type JobSpec, type LaneName } from './pc-job';
import { dropStaleShots, type SourcePlan } from './pc-snapshot';
import type { Parsed } from './e2e-route-args';
import { dropFlags, kindArgs } from './e2e-route-lanes';
import { pcShotDir, FLAKE_SUMMARY } from './e2e-route-summary';
import { e2eJobEnv } from './e2e-route-env';
import { RUN_FILES_ENV, runFilesOf } from './e2e-order';

/** Config that runs the costliest specs first (tools/ci/e2e-order.ts). */
export const ORDERED_CONFIG = 'playwright.ordered.config.ts';

/** Job spec for a kind; flake summaries and --pc-fetch paths come back through out/fetch. */
export function buildSpec(p: Parsed, id: string, lane: LaneName, source: SourcePlan, shots = false, shotTag = '', orderedAvailable = true): JobSpec {
  const base = kindArgs(p);
  const flake = p.kind === 'flake';
  if (p.kind === 'vitest-browser') {
    // `pnpm test:browser` on the PC: vitest browser project (chromium, firefox, webkit); no Playwright flags, retries or frame check.
    return {
      id,
      lane,
      ...(source.tree ? { tree: source.tree } : {}),
      source: { sha: source.sha, ...(source.ref ? { ref: source.ref } : {}), ...(source.sha256 ? { sha256: source.sha256 } : {}) },
      command: ['corepack', 'pnpm', 'exec', 'vitest', 'run', '--project', 'browser', ...p.rest],
      env: {},
      fetch: [...dropStaleShots(p.fetch)],
      preflight: false,
    };
  }
  // Full lane: costliest specs first via the ordered config (Playwright ignores CLI file order; tools/ci/e2e-order.ts), when the tested commit has it.
  const ordered = orderedAvailable && lane === 'full' && p.kind === 'run' && !base.some((a) => a === '--config' || a.startsWith('--config='));
  const args = flake ? [...dropFlags(base, ['--summary-json']), '--summary-json', FLAKE_SUMMARY] : ordered ? ['--config', ORDERED_CONFIG, ...base] : base;
  const spec: JobSpec = {
    id,
    lane,
    ...(source.tree ? { tree: source.tree } : {}),
    source: { sha: source.sha, ...(source.ref ? { ref: source.ref } : {}), ...(source.sha256 ? { sha256: source.sha256 } : {}) },
    command: flake ? ['corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/e2e-flake.ts', ...args] : ['corepack', 'pnpm', 'exec', 'playwright', 'test', ...args],
    // Short and full lanes: one retry so a browser close on the PC shows as "flaky" (reported, not hidden) instead of red. Flake runs stay at 0.
    env: e2eJobEnv({ lane, flake, workers: p.workers ?? LANES[lane].workers, ...(p.retries === undefined ? {} : { retries: p.retries }), ...(shots ? { shotDir: pcShotDir(id) } : {}), ...(shotTag ? { shotTag } : {}), ...(p.fresh ? { fresh: p.fresh } : {}), ...(p.jobEnv || ordered ? { extra: { ...(p.jobEnv ?? {}), ...(ordered && runFilesOf(p.rest).length > 0 ? { [RUN_FILES_ENV]: runFilesOf(p.rest).join(',') } : {}) } } : {}) }),
    fetch: [...dropStaleShots(p.fetch), ...(flake ? [FLAKE_SUMMARY] : []), ...(shots ? [pcShotDir(id)] : [])],
    preflight: true,
    direct: !flake,
  };
  if (p.workers !== undefined) spec.workers = p.workers;
  return spec;
}
