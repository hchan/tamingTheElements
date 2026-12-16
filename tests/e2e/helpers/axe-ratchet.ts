/** Pure ratchet compare for moderate axe findings per screen (no DOM, no Playwright). */
export type AxeCounts = Readonly<Record<string, number>>;

export interface RatchetResult {
  /** Screens whose count went up: these fail the test. */
  readonly failures: string[];
  /** Hints to lower the fixture (count went down) or to record a new screen. */
  readonly hints: string[];
}

export function compareAxeModerate(baseline: AxeCounts, name: string, count: number): RatchetResult {
  const failures: string[] = [];
  const hints: string[] = [];
  const base = baseline[name];
  if (base === undefined) {
    hints.push(`${name}: no baseline, add "${name}": ${String(count)} to tests/e2e/fixtures/axe-moderate.json`);
  } else if (count > base) {
    failures.push(`${name}: moderate axe findings rose from ${String(base)} to ${String(count)}`);
  } else if (count < base) {
    hints.push(`${name}: moderate axe findings fell from ${String(base)} to ${String(count)}, lower tests/e2e/fixtures/axe-moderate.json`);
  }
  return { failures, hints };
}
