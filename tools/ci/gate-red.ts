/** Pure parser for the "RED:" list the gates print above a failure's full log (idea gate-fast-name-red-test-first). */

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
const FAIL_LINE = /^\s*(?:FAIL|❯|×)\s+(?:(?:\[[^\]]+\]|\|[^|]+\|)\s+)?(\S+\.(?:test|spec)\.[cm]?[jt]sx?)\b/;

/** Failing test files named in vitest output (`FAIL  tests/x.test.ts > name`, `❯ tests/x.test.ts (3 tests | 1 failed)`), first-seen order, unique. */
export function parseRedFiles(output: string): string[] {
  const seen = new Set<string>();
  for (const line of output.split('\n')) {
    const m = FAIL_LINE.exec(line.replace(ANSI, ''));
    if (!m) continue;
    // `❯ file (N tests)` also prints for passing files; only count it when it reports a failure
    if (line.includes('❯') && !/\bfailed\b/.test(line)) continue;
    seen.add(m[1] as string);
  }
  return [...seen];
}

/** The short block printed before the full log: `RED:` plus one `  file` line per failing test file; empty when none. */
export function redBlock(steps: readonly { name: string; out: string }[], max = 20): string {
  const files = new Set<string>();
  for (const s of steps) for (const f of parseRedFiles(s.out)) files.add(f);
  const hints = new Set<string>();
  for (const s of steps) for (const l of s.out.split('\n')) {
    const m = /Orphan e2e specs \(.*touched-specs\.json/.exec(l.replace(ANSI, ''));
    if (m) hints.add(m[0]);
  }
  if (files.size === 0) return '';
  const all = [...files];
  const lines = all.slice(0, max).map((f) => `  ${f}`);
  if (all.length > max) lines.push(`  ... and ${all.length - max} more`);
  return `RED:\n${lines.join('\n')}\n${[...hints].map((h) => `${h}\n`).join('')}`;
}
