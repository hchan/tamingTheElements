/** Nightly status reads for the PC gate (split out of pc-gate.ts, which re-exports them). */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { NightlyState } from './pc-gate-logic';
import { redact } from './redact';

const errText = (e: unknown): string => redact(e instanceof Error ? e.message : String(e));

/** Injectable IO for the nightly status reads (tests); real: fs, process.stderr, Date.now. */
export interface NightlyIo { read: (f: string) => string; mtimeMs: (f: string) => number; now: () => number; warn: (s: string) => void }
export const realNightlyIo: NightlyIo = {
  read: (f) => readFileSync(f, 'utf8'),
  mtimeMs: (f) => statSync(f).mtimeMs,
  now: () => Date.now(),
  warn: (s) => { process.stderr.write(`${s}\n`); },
};
/** A corrupt nightly-status.json older than this is treated as idle (no nightly can run that long). */
export const NIGHTLY_CORRUPT_MAX_AGE_MS = 12 * 3_600_000;

type NightlyRead = { kind: 'missing' } | { kind: 'ok'; json: { state?: unknown; startedAt?: string } } | { kind: 'corrupt'; err: string; ageMs: number | null };
function ageOf(f: string, io: NightlyIo): number | null {
  try { return io.now() - io.mtimeMs(f); } catch { return null; }
}
function readNightlyFile(dir: string, io: NightlyIo): NightlyRead {
  const f = join(dir, 'nightly-status.json');
  let text: string;
  try { text = io.read(f); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { kind: 'missing' };
    return { kind: 'corrupt', err: errText(e), ageMs: ageOf(f, io) };
  }
  try {
    const j: unknown = JSON.parse(text);
    if (j === null || typeof j !== 'object') throw new Error('not a JSON object');
    return { kind: 'ok', json: j as { state?: unknown; startedAt?: string } };
  } catch (e) { return { kind: 'corrupt', err: errText(e), ageMs: ageOf(f, io) }; }
}

/** Epoch ms the nightly run started (nightly-status.json startedAt), or null when unknown or the file is missing/corrupt (readNightly, always called first, owns the corrupt warning). */
export function readNightlyStart(dir: string, io: NightlyIo = realNightlyIo): number | null {
  const r = readNightlyFile(dir, io);
  if (r.kind !== 'ok') return null;
  const t = Date.parse(r.json.startedAt ?? '');
  return Number.isNaN(t) ? null : t;
}

/**
 * Missing file: idle, silent. Corrupt file (owner rule: a silent check is red): one stderr line naming the file and error, then
 * the safe direction: 'pending' (the gate holds off the PC rather than collide with a possible nightly), bounded by the file's
 * mtime so a file left torn forever cannot block for good: older than 12 h (or mtime unknown) means idle plus the same line.
 */
export function readNightly(dir: string, io: NightlyIo = realNightlyIo): NightlyState {
  const r = readNightlyFile(dir, io);
  if (r.kind === 'missing') return 'idle';
  if (r.kind === 'ok') return r.json.state === 'pending' ? 'pending' : 'idle';
  const fresh = r.ageMs !== null && r.ageMs < NIGHTLY_CORRUPT_MAX_AGE_MS;
  io.warn(`pc-gate: nightly-status.json UNREADABLE (${join(dir, 'nightly-status.json')}: ${r.err}); treating as ${fresh ? 'pending (fresh, holds the gate)' : 'idle (older than 12 h or age unknown)'}`);
  return fresh ? 'pending' : 'idle';
}
