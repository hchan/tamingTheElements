/**
 * Load-induced gate red (night 2026-12-23: gate:commit at 04:02 on the Mac took 2255 s and 4 core tests hit "Test timed out in 240000ms"
 * while load1 was up to about 129; the same files pass in about 5 s each on an idle Mac). A red made only of test timeouts under high
 * load is not a code verdict: the push job labels it and re-runs the gate once. Pure; the load reader is injected by the caller.
 * Tests: tests/repo/nightly-gate-load.test.ts.
 */
import { CPU_ADAPTIVE_LOAD1 } from './cpu-slot';

/** Mac load1 at or above this makes a timeout-only red "load-induced" (the same bar cpu-slot uses for its adaptive slot). */
export const LOAD_TIMEOUT_LOAD1 = CPU_ADAPTIVE_LOAD1;

export const LOAD_TIMEOUT_LABEL = 'load-induced timeout';

// eslint-disable-next-line no-control-regex -- ANSI colour escapes in vitest output
const ANSI = /\x1b\[[0-9;]*m/g;

/** True when the gate output has at least one failing test, every failing test timed out, and no other gate step (lint, typecheck, ...) failed. */
export function timeoutOnlyRed(output: string): boolean {
  const text = output.replace(ANSI, '');
  const fails = text.split('\n').filter((l) => /\bFAIL\b\s+\S+\s+\S+\.test\.tsx?\b/.test(l)).length;
  const timeouts = (text.match(/Test timed out in \d+ms/g) ?? []).length;
  const otherStep = /^\s*(?:\|\s*)?FAIL\s+(?:lint|typecheck|depcruise|dom|build|legacy)\b/m.test(text);
  return fails > 0 && timeouts >= fails && !otherStep;
}

/** Retry once only when the red is timeouts alone and the Mac was loaded (at gate start or at the red). */
export function loadInducedTimeout(output: string, loadStart: number, loadEnd: number): boolean {
  return Math.max(loadStart, loadEnd) >= LOAD_TIMEOUT_LOAD1 && timeoutOnlyRed(output);
}

export function loadTimeoutNote(loadStart: number, loadEnd: number, retryOk: boolean): string {
  const l = `load1 ${loadStart.toFixed(1)} at gate start, ${loadEnd.toFixed(1)} at the red`;
  return retryOk
    ? `${LOAD_TIMEOUT_LABEL}: gate:commit red was only test timeouts (${l}); one re-run passed`
    : `${LOAD_TIMEOUT_LABEL}: gate:commit red was only test timeouts (${l}); the one re-run was red too or did not fit before the hard stop`;
}

/** Distinct test files named by the ` FAIL <project> <file>.test.ts > ...` lines of a (ANSI-stripped) vitest output. */
export function failedTestFiles(output: string): string[] {
  const files = new Set<string>();
  for (const l of output.replace(ANSI, '').split('\n')) {
    const m = /\bFAIL\b\s+\S+\s+(\S+\.test\.tsx?)\b/.exec(l);
    if (m?.[1]) files.add(m[1]);
  }
  return [...files];
}

interface GateRun { code: number; stdout: string; stderr: string }

/**
 * Run the gate; a timeout-only red at high load is re-run once (never after the hard stop). A red re-run keeps the first output in front
 * of its own, so the status tail still names the failing tests. With `runFiles` the re-run is only `vitest run <timed-out files>` (2026-12-23:
 * two files take 13 s alone, the whole gate took 2255 s under load). `note` is set whenever a re-run was considered.
 */
export function gateWithLoadRetry<R extends GateRun>(runGate: () => R, load1: () => number, stopped: () => boolean, out: (s: string) => void, runFiles?: (files: string[]) => R): { g: R; loadNote?: string } {
  const loadStart = load1();
  const first = runGate();
  const loadEnd = load1();
  if (first.code === 0 || !loadInducedTimeout(`${first.stdout}\n${first.stderr}`, loadStart, loadEnd)) return { g: first };
  const files = failedTestFiles(`${first.stdout}\n${first.stderr}`);
  // Targeted rerun: only the timed-out files (the first red was timeouts alone, so nothing else failed); whole gate when no runner is given.
  const g = stopped() ? first : runFiles && files.length > 0 ? runFiles(files) : runGate();
  const loadNote = loadTimeoutNote(loadStart, loadEnd, g.code === 0);
  out(`nightly push: ${loadNote}\n`);
  return { g: g.code !== 0 && g !== first ? { ...g, stdout: `${first.stdout}\n${g.stdout}` } : g, loadNote };
}
