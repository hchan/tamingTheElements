/** mq-add guard for `pool:check --sim dark` claims: a flag-off sim slice must leave goldens, balance baselines and SIM_VERSION byte-identical (exit 81, MQ_ADD_SIM_DARK_BREACH). */
import { readClaims } from './pool-claim-store';
import { simDarkKey } from './pool-lock-verdict';

const SIM_DATA = /^tests\/fixtures\/(replays|balance)\//;
const VERSION_LINE = /^[+-]\s*export const SIM_VERSION\b/m;

/** Pure: why a dark branch breaks its promise (empty when it keeps it). `versionDiff` is the diff of src/core/version.ts. */
export function simDarkBreaches(changed: readonly string[], versionDiff: string): string[] {
  const out = changed.filter((f) => SIM_DATA.test(f)).map((f) => `${f} (golden or balance baseline)`);
  if (VERSION_LINE.test(versionDiff)) out.push('src/core/version.ts (SIM_VERSION changed)');
  return out;
}

/** True when a live claim under `root` records any of `slugs` as a sim-dark slice. */
export function isSimDarkClaim(root: string, slugs: readonly (string | undefined)[], now: number): boolean {
  const claims = readClaims(root, now);
  return slugs.some((s) => s !== undefined && claims.has(simDarkKey(s.replace(/^wt-/, ''))));
}

export function simDarkMessage(branch: string, breaches: readonly string[]): string {
  return `mq-add: REFUSED ${branch}: claimed with pool:check --sim dark but the diff breaks the flag-off promise:\n${breaches.map((b) => `  ${b}`).join('\n')}\nClaim it with --sim yes (the sim slot) instead.`;
}
