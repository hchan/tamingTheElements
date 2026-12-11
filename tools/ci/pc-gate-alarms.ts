/**
 * pc-gate alarm writers (notification queue lines), split out of pc-gate.ts. Runtime imports never reach pc-gate.ts (type-only Deps).
 * pc-gate.ts re-exports every name here.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { hourStartMs } from './pc-gate-logic';
import { missedGateSlots } from './gate-miss';
import { redact } from './redact';
import { emitUnreadableStatus, heartbeat, missedLine, notice, notifyFile, sloBreachLines, staleVerdict, stalledAlarms, stalledLine, watchdogLine, type SloFindingLite } from './pc-gate-notify';
import { errText, readStored, statusFile, writeStored, type StoredStatus } from './pc-gate-store';
import type { Deps } from './pc-gate';

/**
 * Append at most one state-change line (plus a heartbeat when due) to the notification queue the coordinator monitors.
 * Never throws; with no file (no HOME, no override) nothing is written. The dedupe key and heartbeat time are persisted in the status.
 */
export function emitNotices(d: Deps, s: StoredStatus): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    const now = d.now();
    emitUnreadableStatus(statusFile(d.dir), file, now);
    const id = s.jobId ?? s.failure?.rawId ?? null;
    const n = notice({ now, status: s, lastKey: s.notifiedKey ?? null, logPath: id ? join(d.dir, 'pc-gate', id, 'out', 'output.log') : null });
    const hb = heartbeat(now, s, s.heartbeatAt ?? null);
    const lines = [n?.line, hb].filter((l): l is string => l !== null && l !== undefined);
    // First sighting of a pass records the key without a line (nothing to recover from).
    const key = n?.key ?? (s.state === 'pass' && !s.notifiedKey ? `green:${s.sha ?? '?'}` : null);
    if (lines.length > 0) {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${redact(lines.join('\n'))}\n`);
    }
    if (key !== null || hb) writeStored(d.dir, { ...s, notifiedKey: key ?? s.notifiedKey ?? null, heartbeatAt: hb ? now.getTime() : (s.heartbeatAt ?? null) });
  } catch (e) { d.out(`pc-gate: notify failed (${errText(e)})\n`); }
}

/**
 * Alarm (owner 2026-12-01): 2 or more consecutive daytime clock-hour slots without a pass/red verdict (a submission alone does not serve a slot) while main is untested writes one RED line
 * ("pc-gate MISSED N slots") to the notification queue, once per (count, last submit). Runs before the PC-down and load early returns of
 * tick so a dead PC or a loaded Mac cannot hide it. Never throws.
 */
export function emitMissedAlarm(d: Deps): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    const s = readStored(d.dir);
    const now = d.now();
    const main = d.mainSha();
    const gf = d.gateFacts?.();
    const unknown = gf && 'error' in gf ? gf.error : null;
    const n = gf && !('error' in gf) ? missedGateSlots({ nowMs: now.getTime(), localOffsetMin: d.localOffsetMin?.() ?? 0, ...gf }).length : 0;
    const line = unknown !== null ? missedUnknownLine(now, unknown, main) : missedLine(now, n, main, s.lastSubmitAt ?? null);
    const key = line ? (unknown !== null ? 'missed:unknown' : `missed:${String(n)}:${String(s.lastSubmitAt ?? 0)}`) : null;
    if (key === (s.missedKey ?? null)) return;
    if (line) {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${redact(line)}\n`);
    }
    writeStored(d.dir, { ...s, missedKey: key });
  } catch (e) { d.out(`pc-gate: missed-slot alarm failed (${errText(e)})\n`); }
}

/** RED line when the main log cannot be read: the miss count is UNKNOWN (never zero). */
export const missedUnknownLine = (now: Date, error: string, mainSha: string | null): string =>
  `${now.toISOString()} pc-gate RED stage=missed pc-gate MISSED UNKNOWN (git log of main failed: ${error}), main=${(mainSha ?? '?').slice(0, 7)}`;

/**
 * Append `pc-gate SLO BREACH <stage> missed=N` lines for unacked breaches in slo-status.json (written by slo:check), once per stage+count,
 * so the Monitor sees them without a coordinator tick. Never throws.
 */
export function emitSloBreaches(d: Deps): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    let findings: SloFindingLite[] = [];
    const sloFile = join(d.dir, 'slo-status.json');
    if (existsSync(sloFile)) {
      // Unreadable, unparsable or shapeless: keep sloKeys as is, so the next readable tick does not re-append the same lines.
      try {
        const parsed = JSON.parse(readFileSync(sloFile, 'utf8')) as { findings?: unknown } | null;
        if (parsed === null || !Array.isArray(parsed.findings)) return;
        findings = parsed.findings as SloFindingLite[];
      } catch { return; }
    }
    const s = readStored(d.dir);
    const { lines, keys } = sloBreachLines(d.now(), findings, s.sloKeys ?? []);
    if (lines.length > 0) {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${redact(lines.join('\n'))}\n`);
    }
    if (keys.join() !== (s.sloKeys ?? []).join()) writeStored(d.dir, { ...s, sloKeys: keys });
  } catch (e) { d.out(`pc-gate: slo notify failed (${errText(e)})\n`); }
}

/**
 * Early alarms: one `RED stage=stalled <reason>` line per condition per clock-hour slot (notRunStreak >= 2, job pending >= 50 min, past :45 with no submit)
 * and one `RED stage=watchdog` line when the tick was killed by the watchdog. Deduped through stalledKeys (only the current slot's keys are kept). Never throws.
 */
export function emitStalledAlarms(d: Deps, watchdogMs?: number): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    const s = readStored(d.dir);
    const now = d.now();
    const off = d.localOffsetMin?.() ?? 0;
    const main = d.mainSha();
    const slot = String(hourStartMs(now, off));
    const alarms = stalledAlarms({ now, localOffsetMin: off, mainSha: main, status: s }).map((a) => ({ key: a.key, line: stalledLine(now, main, a.reason) }));
    if (watchdogMs !== undefined) alarms.push({ key: `${slot}:watchdog`, line: watchdogLine(now, watchdogMs) });
    const seen = (s.stalledKeys ?? []).filter((k) => k.startsWith(`${slot}:`));
    const fresh = alarms.filter((a) => !seen.includes(a.key));
    const stale = staleVerdict({ now, localOffsetMin: off, mainSha: main, status: s });
    const staleNew = stale !== null && stale.key !== s.staleKey;
    if (staleNew) fresh.push({ key: `${slot}:stale-verdict`, line: stalledLine(now, main, stale.reason).replace('stage=stalled', 'stage=stale-verdict') });
    const staleKey = stale === null ? null : stale.key;
    if (fresh.length === 0) { if ((s.staleKey ?? null) !== staleKey) writeStored(d.dir, { ...s, staleKey }); return; }
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${redact(fresh.map((a) => a.line).join('\n'))}\n`);
    writeStored(d.dir, { ...s, staleKey, stalledKeys: [...seen, ...fresh.filter((a) => !a.key.endsWith(':stale-verdict')).map((a) => a.key)] });
  } catch (e) { d.out(`pc-gate: stalled alarm failed (${errText(e)})\n`); }
}
