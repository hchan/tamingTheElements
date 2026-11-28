import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { coordDir, formatLive, formatQueue, formatReady, orphanRows, parseLive, parseQueue, parseReady, readCoord, showCoord, writeCoord, type LiveRow, type QueueRow, type ReadyRow } from '../../tools/ci/coord-state';

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
const tmp = (): string => { const d = mkdtempSync(join(tmpdir(), 'tte-coord-')); dirs.push(d); return d; };

const q: QueueRow[] = [
  { done: false, branch: 'wt-a', id: 'S16', risk: 'normal', wt: '/w/a', head: 'abc123', gate: 'fast', added: '2026-11-27T10:00:00Z' },
  { done: true, branch: 'wt-b', id: 'S17', risk: 'core', wt: '/w/b', head: 'def456', gate: 'none', added: '2026-11-27T11:00:00Z', merged: '999aaa' },
];
const l: LiveRow[] = [{ agent: 'a1', worktree: '/w/a', port: '4101', idea: 'x.md', model: 'sonnet', started: '2026-11-27T10:00:00Z', lastOutput: '2026-11-27T10:05:00Z', state: 'running' }];
const r: ReadyRow[] = [{ slug: 'camera-zoom', size: 'M', files: ['a.ts', 'b.ts'], shared: ['package.json'], sim: true, probe: ['cameraZoom'] }, { slug: 'x', size: 'S', files: [], shared: [], sim: false, probe: [] }];

describe('coord-state', () => {
  it('round-trips queue, live and ready', () => {
    expect(parseQueue(formatQueue(q))).toEqual(q);
    expect(parseLive(formatLive(l))).toEqual(l);
    expect(parseReady(formatReady(r))).toEqual(r);
  });
  it('tolerates junk and empty text', () => {
    expect(parseQueue('hello\n\n- not a row\n')).toEqual([]);
    expect(parseLive('')).toEqual([]);
    expect(parseReady('# title\n- k:v | size:S\n')).toEqual([]);
  });
  it('flags live rows with last output older than 15 minutes as orphans', () => {
    const now = Date.parse('2026-11-27T10:10:00Z');
    expect(orphanRows(l, now)).toEqual([]);
    expect(orphanRows(l, now + 20 * 60_000)).toEqual(l);
  });
  it('writes atomically (no tmp left) and shows all files plus the gate status', () => {
    const common = tmp();
    const dir = coordDir(common);
    writeCoord(dir, 'queue.md', formatQueue(q));
    writeCoord(dir, 'queue.md', formatQueue(q.slice(0, 1)));
    expect(readdirSync(dir)).toEqual(['queue.md']);
    expect(parseQueue(readCoord(dir, 'queue.md'))).toEqual(q.slice(0, 1));
    expect(readCoord(dir, 'live.md')).toBe('');
    const out = showCoord(common);
    expect(out).toContain('== queue.md ==');
    expect(out).toContain('wt-a');
    expect(out).toContain('== ready.md ==\n(empty)');
    expect(out).toContain('== pc-gate-status ==\n(none)');
  });
});
