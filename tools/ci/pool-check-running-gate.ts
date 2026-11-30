/**
 * pool:check: an idea whose only remaining step is a gate that is already running (PC gate or nightly) is not offered to builders
 * (they could only wait). `--next` hides it and `--claim` refuses it with exit 22, both naming the running gate.
 * Idea marker: a sentence "only remaining step ... <pc gate|nightly|gate>" (or "only step"), or front matter `waits-on-gate: pc|nightly|any`.
 * Running = `pc-gate-status.json` state `pending`, or `nightly-status.json` state `pending` (in `<git common dir>/tte-gate`).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { STALE_PENDING_MS } from './pc-gate-logic';

export const EXIT_GATE_RUNNING = 22;
export type GateName = 'pc-gate' | 'nightly';

const ONLY_STEP = /\bonly (?:remaining )?step\b[^.\n]*?\b(pc[- ]gate|nightly|gate)\b/i;
const FRONT = /^waits-on-gate:\s*(pc|nightly|any)\s*$/im;

/** Which gate the idea waits on (`any` = whichever runs), or undefined when its remaining work is not just a gate. */
export function waitsOnGate(text: string): GateName | 'any' | undefined {
  const f = FRONT.exec(text)?.[1]?.toLowerCase();
  if (f) return f === 'pc' ? 'pc-gate' : f === 'nightly' ? 'nightly' : 'any';
  const m = ONLY_STEP.exec(text)?.[1]?.toLowerCase();
  if (!m) return undefined;
  return m.startsWith('pc') ? 'pc-gate' : m === 'nightly' ? 'nightly' : 'any';
}

/**
 * Gates currently running, read from the status files under `gateDir`. `pending` counts only while fresh (within STALE_PENDING_MS of
 * `pendingSince` / `startedAt`; a missing or unparsable time is stale, as in pc-gate-logic); unreadable files count as not running.
 */
export function runningGates(gateDir: string, now: number = Date.now()): GateName[] {
  const pending = (file: string, since: (j: Record<string, unknown>) => number): boolean => {
    try {
      const j = JSON.parse(readFileSync(join(gateDir, file), 'utf8')) as Record<string, unknown>;
      return j['state'] === 'pending' && now - since(j) <= STALE_PENDING_MS;
    } catch { return false; }
  };
  const ms = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) : NaN);
  const age = (v: unknown): number => { const t = ms(v); return Number.isFinite(t) ? t : -Infinity; };
  return [
    ...(pending('pc-gate-status.json', (j) => age(j['pendingSince'])) ? ['pc-gate' as const] : []),
    ...(pending('nightly-status.json', (j) => age(j['startedAt'])) ? ['nightly' as const] : []),
  ];
}

/** The running gate that is this idea's only step, or undefined (idea launchable). */
export function runningGateReason(text: string, running: readonly GateName[]): string | undefined {
  const w = waitsOnGate(text);
  if (!w) return undefined;
  const hit = w === 'any' ? running[0] : running.find((g) => g === w);
  return hit ? `only remaining step is the running ${hit}` : undefined;
}
