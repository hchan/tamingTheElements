/**
 * Pure scanning logic of the three cheap test-timeout guards (tests/repo/no-low-test-timeouts, test-timeout-floor and
 * spawn-timeout-guard), shared with `mq-add-guard.ts` so a branch's changed test files are refused at queue time.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The global per-test timeout in vitest.config.ts (read from the source; the config does not export it without importing vitest). */
export function globalTimeoutMs(root: string): number {
  return Number(/const TEST_TIMEOUT_MS = ([\d_]+);/.exec(readFileSync(join(root, 'vitest.config.ts'), 'utf8'))?.[1]?.replaceAll('_', ''));
}

/** Trailing numeric timeout of a multi-line it()/test() (`}, 60_000);`) or a `{ timeout: N }` option. */
const OVERRIDE = /^\s*\},\s*([\d_]+)\);?\s*$|\{\s*timeout:\s*([\d_]+)\s*\}/;
/** Polling-helper timeouts (`expect.poll`, `vi.waitFor`, `page.waitFor*`) are not per-test timeouts. */
const POLL_HELPER = /\b(?:poll|waitFor\w*)\(/;
/** A child-process call on the line: its `{ timeout: N }` bounds the child, not the test. */
const SPAWN_CALL = /\b(?:spawnSync|execFileSync|execSync|execFile|spawn)\(/;
/** A same-line `timeout-floor-ok: <reason>` comment keeps a deliberate low override. */
const FLOOR_OK = /timeout-floor-ok:/;

/** Lines of `text` that carry a per-test timeout below `floorMs`, as `<line> <ms> ms`. */
export function lowOverrides(text: string, floorMs: number): string[] {
  const low: string[] = [];
  text.split('\n').forEach((line, i) => {
    const m = OVERRIDE.exec(line);
    const ms = Number((m?.[1] ?? m?.[2] ?? '').replaceAll('_', ''));
    if (m && !FLOOR_OK.test(line) && !(m[2] !== undefined && (POLL_HELPER.test(line) || SPAWN_CALL.test(line))) && ms < floorMs) low.push(`${String(i + 1)} ${String(ms)} ms`);
  });
  return low;
}

const CLOSING = /^\s*\}, ?([0-9_]+)\);?(?!.*timeout-floor-ok).*$/gm;
const MIN_TIMEOUT_MS = 1000;

/** Closing `}, N);` lines with 1000 <= N < floorMs and no `timeout-floor-ok` marker, as `{ line, text }`. */
export function closingLowTimeouts(text: string, floorMs: number): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  for (const m of text.matchAll(CLOSING)) {
    const ms = Number((m[1] ?? '').replaceAll('_', ''));
    if (ms >= MIN_TIMEOUT_MS && ms < floorMs) out.push({ line: text.slice(0, m.index).split('\n').length, text: m[0].trim() });
  }
  return out;
}

const SPAWN = /\b(spawnSync|execFileSync|execSync|spawn|execFile)\(/g;

/** Each spawn call with no `timeout` (and no `spawn-timeout-ok`) in its argument list: its 1-based line and source text. */
export function unboundedSpawnsAt(text: string): { line: number; text: string }[] {
  const bad: { line: number; text: string }[] = [];
  for (const m of text.matchAll(SPAWN)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    while (i < text.length && depth > 0) {
      const c = text[i];
      if (c === '(') depth++;
      else if (c === ')') depth--;
      i++;
    }
    const args = text.slice(start, i - 1);
    if (!/\btimeout\b/.test(args) && !/spawn-timeout-ok/.test(args)) bad.push({ line: text.slice(0, m.index).split('\n').length, text: `${m[1] ?? 'spawn'}(${args.slice(0, 60).replace(/\s+/g, ' ')}` });
  }
  return bad;
}

/** The source text of each spawn call that has no `timeout` in its argument list. */
export function unboundedSpawns(text: string): string[] {
  return unboundedSpawnsAt(text).map((b) => b.text);
}

/** Timeouts given as numeric literals at or above `limitMs`. */
export function timeoutsAtOrAbove(text: string, limitMs: number): string[] {
  return [...text.matchAll(/\btimeout: ?([0-9_]+)\b/g)]
    .map((m) => Number((m[1] ?? '').replaceAll('_', '')))
    .filter((ms) => ms >= limitMs)
    .map(String);
}

/** Violations of the three guards in one test file (`path` repo-relative, `text` its content), as `path:line rule: detail`. */
export function timeoutGuardViolations(path: string, text: string, globalMs: number): string[] {
  const out: string[] = [];
  if (/^(tests|src)\/.*\.test\.ts$/.test(path)) {
    for (const l of lowOverrides(text, globalMs)) {
      const [line = '', ...rest] = l.split(' ');
      out.push(`${path}:${line} no-low-test-timeouts: per-test timeout ${rest.join(' ')} is below the global ${String(globalMs)} ms (delete it or add \`timeout-floor-ok: <reason>\`)`);
    }
    for (const c of closingLowTimeouts(text, globalMs)) out.push(`${path}:${String(c.line)} test-timeout-floor: \`${c.text}\` is below the global ${String(globalMs)} ms`);
  }
  if (/^tests\/repo\/[^/]+\.test\.ts$/.test(path) && path !== 'tests/repo/spawn-timeout-guard.test.ts') {
    for (const b of unboundedSpawnsAt(text)) out.push(`${path}:${String(b.line)} spawn-timeout-guard: spawn without a timeout option: ${b.text}`);
    for (const ms of timeoutsAtOrAbove(text, globalMs)) out.push(`${path} spawn-timeout-guard: timeout ${ms} is at or above the global ${String(globalMs)} ms`);
  }
  return out;
}
