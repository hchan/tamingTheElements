/** Pure decision for the gate's lone-red rerun: parse failing test files from vitest output and decide whether to rerun them once. */

/** Most failing files that still count as load flakiness; 3+ is a real regression. */
export const MAX_RERUN_FILES = 2;

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;

/** Distinct test files with a FAIL line in vitest output (`FAIL  path > suite > test`, or `FAIL  path [ project ]`). */
export function parseFailingFiles(out: string): string[] {
  const files = new Set<string>();
  for (const line of out.replace(ANSI, '').split('\n')) {
    const m = /^\s*FAIL\s+(?:\|[\w-]+\|\s+)?(\S+\.(?:test|spec)\.[cm]?[jt]sx?)/.exec(line);
    if (m) files.add(m[1] as string);
  }
  return [...files];
}

/** Files to rerun once, or [] when the gate must fail as before (disabled, no parsable file, or too many). */
export function rerunCandidates(step: string, code: number, out: string, env: NodeJS.ProcessEnv = process.env): string[] {
  if (step !== 'test' || code === 0 || code === 143 || env['TTE_GATE_NO_RERUN'] === '1') return [];
  const files = parseFailingFiles(out);
  return files.length >= 1 && files.length <= MAX_RERUN_FILES ? files : [];
}
