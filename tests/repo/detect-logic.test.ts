import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { detect, type Snapshot } from '../../tools/ci/detect-logic';

const dir = join(__dirname, '..', 'fixtures', 'detect');
interface Fixture { name: string; expect: string[]; snapshot: Snapshot }
const load = (f: string): Fixture => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Fixture;
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const healthy = (): Snapshot => load('healthy-day.json').snapshot;

describe('detect-logic fixtures', () => {
  for (const f of files) {
    const fx = load(f);
    it(fx.name, () => { expect(detect(fx.snapshot)).toEqual(fx.expect); });
  }
});

describe('detect-logic rules', () => {
  it('a missing input is never OK', () => {
    for (const k of ['loaded', 'beats', 'awake', 'gates', 'commits', 'nightly', 'origin', 'localAhead', 'fixloop'] as const) {
      const s = Object.fromEntries(Object.entries(healthy()).filter(([key]) => key !== k));
      expect(detect(s as unknown as Snapshot), k).toContain(`input-missing:${k}`);
    }
    expect(detect({} as Snapshot)).toEqual(['input-missing:now']);
  });

  it('a stale and a failed job (exit 124) are red', () => {
    const s = healthy();
    s.beats = {
      ...s.beats,
      'dev.tte.pc-gate-tick': { at: '2026-12-01T14:00:00+01:00', exit: 0 },
      'dev.tte.redmain-fix-tick': { at: '2026-12-01T14:55:00+01:00', exit: 124 },
    };
    expect(detect(s)).toEqual(['job-stale:dev.tte.pc-gate-tick', 'job-failed:dev.tte.redmain-fix-tick']);
  });

  it('push-stale needs local main ahead and 26 h without a move', () => {
    const s = healthy();
    s.origin = { sha: 'x', at: '2026-11-30T12:00:00+01:00' };
    expect(detect(s)).toEqual([]);
    s.localAhead = 2;
    expect(detect(s)).toEqual(['push-stale', 'fixloop-missing:2026-11-30']);
    s.fixloop = { at: '2026-12-01T05:40:00+01:00' };
    expect(detect(s)).toEqual(['push-stale']);
  });

  it('fixloop-missing after an unpushed night, quiet once a fix status exists', () => {
    const s = healthy();
    s.now = { iso: '2026-12-01T06:00:00+01:00', tzOffsetMin: 60 };
    s.awake = [['2026-11-30T20:00:00+01:00', '2026-12-01T06:00:00+01:00']];
    s.nightly = { state: 'pass', at: '2026-12-01T03:00:00+01:00' };
    s.origin = { sha: 'x', at: '2026-11-30T20:00:00+01:00' };
    s.localAhead = 3;
    s.beats = Object.fromEntries(Object.keys(s.beats ?? {}).map((l) => [l, { at: '2026-12-01T05:58:00+01:00', exit: 0 }]));
    expect(detect(s)).toEqual(['fixloop-missing:2026-11-30']);
    s.fixloop = { at: '2026-12-01T05:35:00+01:00' };
    expect(detect(s)).toEqual([]);
  });

  it('no night checks after 22:30 local', () => {
    const s = healthy();
    s.now = { iso: '2026-12-01T23:00:00+01:00', tzOffsetMin: 60 };
    s.awake = [['2026-11-30T20:00:00+01:00', '2026-12-01T23:00:00+01:00']];
    s.beats = Object.fromEntries(Object.keys(s.beats ?? {}).map((l) => [l, { at: '2026-12-01T22:58:00+01:00', exit: 0 }]));
    s.nightly = { state: 'not-run', at: '2026-12-01T02:00:00+01:00' };
    expect(detect(s)).toEqual([]);
  });
});

describe('detect-logic gate coverage (the gate only runs on main tip)', () => {
  // main's first-parent history, oldest first; healthy() is at 15:00+01:00, awake all day.
  const at = (hhmm: string): string => `2026-12-01T${hhmm}:00+01:00`;
  const chain = [{ sha: 'm1', at: at('09:00') }, { sha: 'm2', at: at('10:00') }, { sha: 'm3', at: at('11:00') }];
  const gate = (sha: string, hhmm: string, verdict: string = 'pass'): { sha: string; at: string; verdict: string } => ({ sha, at: at(hhmm), verdict });
  const withGates = (gates: Snapshot['gates'], commits: Snapshot['commits'] = chain): Snapshot => ({ ...healthy(), commits, gates });

  it('a verdict on a later tip covers every earlier commit, pass or red', () => {
    expect(detect(withGates([gate('m3', '11:20')]))).toEqual([]);
    expect(detect(withGates([gate('m3', '11:20', 'red')]))).toEqual([]);
  });

  it('a true gap is exactly one key, however many commits are in it', () => {
    expect(detect(withGates([gate('m1', '09:20')]))).toEqual(['gate-no-verdict:main']);
    expect(detect(withGates([]))).toEqual(['gate-no-verdict:main']);
  });

  it('the key is the same as commits arrive and age out, and clears once a gate covers the gap', () => {
    const grown = [...chain, { sha: 'm4', at: at('12:00') }];
    expect(detect(withGates([], grown))).toEqual(['gate-no-verdict:main']);
    expect(detect(withGates([], grown.slice(2)))).toEqual(['gate-no-verdict:main']);
    expect(detect(withGates([gate('m4', '12:30')], grown))).toEqual([]);
  });

  it('no verdict, an earlier commit and a verdict older than the commit cover nothing later', () => {
    expect(detect(withGates([gate('m3', '11:20', 'not-run')]))).toEqual(['gate-no-verdict:main']);
    expect(detect(withGates([gate('m2', '10:20')]))).toEqual(['gate-no-verdict:main']);
    expect(detect(withGates([gate('m3', '08:00')]))).toEqual(['gate-no-verdict:main']);
  });

  it('a commit younger than the awake allowance is not a gap yet', () => {
    expect(detect(withGates([gate('m3', '11:20')], [...chain, { sha: 'm4', at: at('14:30') }]))).toEqual([]);
  });

  it('a night commit needs no verdict of its own, and its verdict covers the day before', () => {
    const night = [{ sha: 'd1', at: '2026-11-30T21:00:00+01:00' }, { sha: 'n1', at: '2026-11-30T23:00:00+01:00' }];
    expect(detect(withGates([], night.slice(1)))).toEqual([]);
    expect(detect(withGates([{ sha: 'n1', at: '2026-11-30T23:30:00+01:00', verdict: 'pass' }], night))).toEqual([]);
  });
});
