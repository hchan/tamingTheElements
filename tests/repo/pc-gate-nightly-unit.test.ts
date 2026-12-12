import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  NIGHTLY_CORRUPT_MAX_AGE_MS, readNightly, readNightlyStart, realNightlyIo, type NightlyIo,
} from '../../tools/ci/pc-gate-nightly';

const NOW = 1_800_000_000_000;
const HOUR = 3_600_000;

function fakeIo(over: Partial<NightlyIo> & { text?: string | Error; mtime?: number | Error } = {}): NightlyIo & { warns: string[] } {
  const warns: string[] = [];
  const { text, mtime, ...rest } = over;
  return {
    read: () => { if (text instanceof Error) throw text; return text ?? ''; },
    mtimeMs: () => { if (mtime instanceof Error) throw mtime; return mtime ?? NOW; },
    now: () => NOW,
    warn: (s) => { warns.push(s); },
    ...rest,
    warns,
  };
}
const enoent = (): Error => Object.assign(new Error('no such file'), { code: 'ENOENT' });

describe('pc-gate-nightly readNightly (injected io)', () => {
  it('missing file is idle and silent', () => {
    const io = fakeIo({ text: enoent() });
    expect(readNightly('d', io)).toBe('idle');
    expect(io.warns).toEqual([]);
  });

  it('state pending is pending, any other state or none is idle, silently', () => {
    for (const [body, want] of [
      ['{"state":"pending"}', 'pending'], ['{"state":"done"}', 'idle'], ['{}', 'idle'], ['{"state":1}', 'idle'],
    ] as const) {
      const io = fakeIo({ text: body });
      expect(readNightly('d', io)).toBe(want);
      expect(io.warns).toEqual([]);
    }
  });

  it('corrupt JSON with a fresh mtime is pending and warns once naming the file', () => {
    const io = fakeIo({ text: '{torn', mtime: NOW - HOUR });
    expect(readNightly('dir', io)).toBe('pending');
    expect(io.warns).toHaveLength(1);
    expect(io.warns[0]).toContain(join('dir', 'nightly-status.json'));
    expect(io.warns[0]).toContain('UNREADABLE');
    expect(io.warns[0]).toContain('pending (fresh, holds the gate)');
  });

  it('corrupt file at or past 12 h is idle with the same warning; just under is pending', () => {
    for (const age of [NIGHTLY_CORRUPT_MAX_AGE_MS, NIGHTLY_CORRUPT_MAX_AGE_MS + 1]) {
      const io = fakeIo({ text: '{torn', mtime: NOW - age });
      expect(readNightly('d', io)).toBe('idle');
      expect(io.warns[0]).toContain('idle (older than 12 h or age unknown)');
    }
    const just = fakeIo({ text: '{torn', mtime: NOW - NIGHTLY_CORRUPT_MAX_AGE_MS + 1 });
    expect(readNightly('d', just)).toBe('pending');
  });

  it('corrupt file with an unreadable mtime is idle (age unknown)', () => {
    const io = fakeIo({ text: '{torn', mtime: new Error('stat failed') });
    expect(readNightly('d', io)).toBe('idle');
    expect(io.warns[0]).toContain('age unknown');
  });

  it('JSON that is not an object is corrupt', () => {
    for (const body of ['null', '42', '"x"', 'true']) {
      const io = fakeIo({ text: body, mtime: NOW });
      expect(readNightly('d', io)).toBe('pending');
      expect(io.warns[0]).toContain('not a JSON object');
    }
  });

  it('a non-ENOENT read error is corrupt and its message is reported', () => {
    const io = fakeIo({ text: Object.assign(new Error('boom EACCES'), { code: 'EACCES' }), mtime: NOW });
    expect(readNightly('d', io)).toBe('pending');
    expect(io.warns[0]).toContain('boom EACCES');
  });

  it('a thrown non-Error value is stringified', () => {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- the code under test must survive non-Error throws
    const io = fakeIo({ read: () => { throw 'plain string failure'; }, mtime: NOW });
    expect(readNightly('d', io)).toBe('pending');
    expect(io.warns[0]).toContain('plain string failure');
  });
});

describe('pc-gate-nightly readNightlyStart (injected io)', () => {
  it('returns the epoch ms of startedAt', () => {
    const iso = '2026-12-12T01:00:00.000Z';
    expect(readNightlyStart('d', fakeIo({ text: JSON.stringify({ startedAt: iso }) }))).toBe(Date.parse(iso));
  });

  it('is null for a missing or unparsable startedAt, a missing file and a corrupt file, never warning', () => {
    for (const text of ['{}', '{"startedAt":"nope"}', enoent(), '{torn', 'null']) {
      const io = fakeIo({ text });
      expect(readNightlyStart('d', io)).toBeNull();
      expect(io.warns).toEqual([]);
    }
  });
});

describe('pc-gate-nightly real io (temp dir under .scratch)', () => {
  let dir = '';
  beforeEach(() => {
    const base = resolve(__dirname, '../../.scratch');
    mkdirSync(base, { recursive: true });
    dir = mkdtempSync(join(base, 'pc-gate-nightly-'));
  });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('realNightlyIo reads a file, reports mtime and clock, and warns to stderr', () => {
    const f = join(dir, 'x.json');
    writeFileSync(f, 'hello');
    expect(realNightlyIo.read(f)).toBe('hello');
    expect(Math.abs(realNightlyIo.now() - realNightlyIo.mtimeMs(f))).toBeLessThan(60_000);
    expect(() => realNightlyIo.mtimeMs(join(dir, 'absent'))).toThrow();
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      realNightlyIo.warn('hi');
      expect(spy).toHaveBeenCalledWith('hi\n');
    } finally { spy.mockRestore(); }
  });

  it('default io: missing file is idle; pending file is pending', () => {
    expect(readNightly(dir)).toBe('idle');
    expect(readNightlyStart(dir)).toBeNull();
    writeFileSync(join(dir, 'nightly-status.json'), JSON.stringify({ state: 'pending', startedAt: '2026-12-12T00:00:00Z' }));
    expect(readNightly(dir)).toBe('pending');
    expect(readNightlyStart(dir)).toBe(Date.parse('2026-12-12T00:00:00Z'));
  });
});
