/**
 * Every failing test of a red gate:commit (night 2026-12-23: 4 timeouts in 3 files, but the status kept only the last 40 output lines, so
 * failures 1 and 2 were lost). Pure: pulls the ANSI-stripped vitest ` FAIL ` lines and the `❯ path:line` locations out of the full output.
 * Tests: tests/repo/nightly-gate-fails.test.ts.
 */
export const GATE_FAILS_MAX = 30;

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, 'g');

export function gateFails(output: string): string[] {
  const seen = new Set<string>();
  for (const raw of output.replace(ANSI, '').split('\n')) {
    const l = raw.trim().replace(/\s+/g, ' ');
    const fail = /^FAIL\s+\S/.test(l);
    const loc = /^❯ \S+:\d+/.test(l);
    if (fail || loc) seen.add(loc ? l.slice(2) : l);
    if (seen.size >= GATE_FAILS_MAX) break;
  }
  return [...seen];
}
