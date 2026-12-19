import { describe, expect, it } from 'vitest';
import { asTournament, buildReport, formatReport, ratesOf, statsOf } from '../../tools/sim/hard-spread-pure';

const t = (...xs: [string, number][]) => ({ ranking: xs.map(([race, winRate]) => ({ race, winRate })) });

describe('hard-spread-pure audit 1218ag', () => {
  it('asTournament validates shape', () => {
    const ok = t(['a', 0], ['b', 1]);
    expect(asTournament('x', ok)).toBe(ok);
    const bads: unknown[] = [null, {}, { ranking: [null] }, t(['a', 1.01]), t(['a', -0.1]), t(['a', Number.NaN]), { ranking: [{ race: 1, winRate: 0.5 }] }, { ranking: [{ race: 'a', winRate: '0.5' }] }];
    for (const bad of bads) expect(() => asTournament('lbl', bad)).toThrow('lbl: not a tournament JSON');
  });

  it('ratesOf rounds to 0.1 percent; statsOf finds extremes and population sd', () => {
    expect([...ratesOf(t(['a', 0.5449]))]).toEqual([['a', 54.5]]);
    const s = statsOf('L', new Map([['b', 60], ['a', 40], ['c', 50]]));
    expect(s).toEqual({ label: 'L', sd: 8.16, min: 40, minHero: 'a', max: 60, maxHero: 'b' });
    expect(() => statsOf('E', new Map())).toThrow('no heroes in E');
  });

  it('buildReport flags over/under only when true on every set, sorts rows', () => {
    const a = t(['x', 0.7], ['y', 0.3], ['z', 0.5], ['w', 0.7]);
    const b = t(['x', 0.66], ['y', 0.34], ['z', 0.5], ['w', 0.65]);
    const r = buildReport([{ label: 'A', tournament: a }, { label: 'B', tournament: b }]);
    expect(r.rows.map((x) => [x.hero, x.avg, x.flag])).toEqual([
      ['x', 68, 'over'], ['w', 67.5, ''], ['z', 50, ''], ['y', 32, 'under'],
    ]);
    expect(r.over).toEqual(['x']);
    expect(r.under).toEqual(['y']);
    expect(r.sets.map((s) => s.label)).toEqual(['A', 'B']);
    expect(r.avg.label).toBe('avg');
    expect(buildReport([{ label: 'A', tournament: a }], 70, 31).over).toEqual([]);
    expect(buildReport([{ label: 'A', tournament: a }, { label: 'B', tournament: b }], 65, 34).under).toEqual([]);
    expect(() => buildReport([])).toThrow('need at least one tournament');
    expect(() => buildReport([{ label: 'A', tournament: a }, { label: 'B', tournament: t(['x', 0.5]) }])).toThrow('hero list of B differs from A');
    expect(() => buildReport([{ label: 'A', tournament: t(['x', 0.5]) }, { label: 'B', tournament: t(['q', 0.5]) }])).toThrow('differs');
  });

  it('ties keep the alphabetically first hero; a superset hero list is rejected', () => {
    const s = statsOf('T', new Map([['d', 70], ['c', 70], ['b', 30], ['a', 30]]));
    expect(s.minHero).toBe('a');
    expect(s.maxHero).toBe('c');
    expect(() =>
      buildReport([{ label: 'A', tournament: t(['x', 0.5]) }, { label: 'B', tournament: t(['x', 0.5], ['y', 0.5]) }]),
    ).toThrow('hero list of B differs from A');
  });

  it('formatReport layout', () => {
    const r = buildReport([{ label: 'A', tournament: t(['x', 0.7], ['y', 0.3]) }]);
    expect(formatReport(r, 'T')).toBe([
      '## T',
      'A: sd 20.00 min 30.0 (y) max 70.0 (x)',
      'avg: sd 20.00 min 30.0 (y) max 70.0 (x)',
      '| hero | A | avg |',
      '|---|---|---|',
      '| x over | 70.0 | 70.0 |',
      '| y under | 30.0 | 30.0 |',
      'over: x',
      'under: y',
    ].join('\n'));
    const none = buildReport([{ label: 'A', tournament: t(['x', 0.5]) }]);
    expect(formatReport(none, 'T')).toContain('over: -\nunder: -');
  });
});
