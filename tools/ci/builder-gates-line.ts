// One coord:tick line with the gate state of builder worktrees, read from each `.scratch/resubmit.log`.
// rc=0 green; rc=75, rc=94 or rc=95 (PC busy, nothing tested) retry (counted pending); no rc line pending; any other rc red (with `  failing: ` lines).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXIT_PC_BUSY } from './pc-gate-logic';

export interface BuilderLog { name: string; logText: string }
export type GateState = { kind: 'pending' } | { kind: 'green' } | { kind: 'red'; rc: number; failing: string[] };

const RETRY_RCS = new Set([75, 94, EXIT_PC_BUSY]);

export function gateState(logText: string): GateState {
  const rcs = [...logText.matchAll(/^rc=(\d+)\s*$/gm)];
  const last = rcs[rcs.length - 1];
  if (!last) return { kind: 'pending' };
  const rc = Number(last[1]);
  if (rc === 0) return { kind: 'green' };
  if (RETRY_RCS.has(rc)) return { kind: 'pending' };
  const failing = [...logText.matchAll(/^ {2}failing: (.+)$/gm)].map((m) => (m[1] as string).trim());
  return { kind: 'red', rc, failing };
}

/** `gates: N pending, M green not queued, K red (names)`; null when there are no logs. */
export function builderGatesLine(logs: readonly BuilderLog[]): string | null {
  if (logs.length === 0) return null;
  let pending = 0;
  let green = 0;
  const red: string[] = [];
  for (const l of logs) {
    const s = gateState(l.logText);
    if (s.kind === 'pending') pending++;
    else if (s.kind === 'green') green++;
    else red.push(`${l.name} rc=${String(s.rc)}${s.failing.length ? ` failing: ${s.failing.join('; ')}` : ''}`);
  }
  return `gates: ${String(pending)} pending, ${String(green)} green not queued, ${String(red.length)} red${red.length ? ` (${red.join(', ')})` : ''}`;
}

/** Reads `<dir>/*\/.scratch/resubmit.log`; unreadable logs and worktrees without one are skipped. */
export function collectBuilderLogs(worktreesDir: string): BuilderLog[] {
  const out: BuilderLog[] = [];
  try {
    for (const name of readdirSync(worktreesDir).sort()) {
      const f = join(worktreesDir, name, '.scratch', 'resubmit.log');
      try { if (existsSync(f)) out.push({ name, logText: readFileSync(f, 'utf8') }); } catch { /* unreadable: skip */ }
    }
  } catch { /* no worktrees dir */ }
  return out;
}
