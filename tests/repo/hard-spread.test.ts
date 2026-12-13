import { describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/sim/hard-spread';
import {
  asTournament,
  buildReport,
  formatReport,
  statsOf,
  type TournamentLike,
} from '../../tools/sim/hard-spread-pure';

const t = (rates: Record<string, number>): TournamentLike => ({
  ranking: Object.entries(rates).map(([race, winRate]) => ({ race, winRate })),
});
// Set A 90/50/10: mean 50, population sd sqrt(3200/3) = 32.66. Set B 80/40/20 gives 24.94; the per-hero average 85/45/15 gives 28.67.
const a = t({ echo: 0.9, fiara: 0.5, quarrak: 0.1 });
const b = t({ echo: 0.8, fiara: 0.4, quarrak: 0.2 });

describe('hard-spread-pure', () => {
  it('computes sd, min and max per set (fails if the spread maths breaks)', () => {
    const r = buildReport([
      { label: 'A', tournament: a },
      { label: 'B', tournament: b },
    ]);
    expect(r.sets[0]).toMatchObject({
      sd: 32.66,
      min: 10,
      minHero: 'quarrak',
      max: 90,
      maxHero: 'echo',
    });
    expect(r.sets[1]).toMatchObject({ sd: 24.94, min: 20, max: 80 });
    expect(r.avg).toMatchObject({ sd: 28.67, min: 15, max: 85 });
  });
  it('flags over and under only when every set agrees', () => {
    const r = buildReport([
      { label: 'A', tournament: t({ echo: 0.9, fiara: 0.7, quarrak: 0.1, pax: 0.5 }) },
      { label: 'B', tournament: t({ echo: 0.8, fiara: 0.6, quarrak: 0.2, pax: 0.5 }) },
    ]);
    expect(r.over).toEqual(['echo']);
    expect(r.under).toEqual(['quarrak']);
  });
  it('rejects sets with different heroes and empty input', () => {
    expect(() =>
      buildReport([
        { label: 'A', tournament: a },
        { label: 'B', tournament: t({ echo: 0.5 }) },
      ]),
    ).toThrow(/differs/);
    expect(() => buildReport([])).toThrow();
    expect(() => statsOf('x', new Map())).toThrow();
  });
  it('formats like the hand-built tables', () => {
    const out = formatReport(
      buildReport([
        { label: '1001', tournament: a },
        { label: '2001', tournament: b },
      ]),
      '1v1',
    );
    expect(out).toContain('## 1v1\n1001: sd 32.66 min 10.0 (quarrak) max 90.0 (echo)');
    expect(out).toContain('| hero | 1001 | 2001 | avg |');
    expect(out).toContain('| echo over | 90.0 | 80.0 | 85.0 |');
    expect(out).toContain('| quarrak under | 10.0 | 20.0 | 15.0 |');
  });
});

describe('asTournament', () => {
  const msg = /^x: not a tournament JSON \(want ranking\[\]\.race string, winRate 0\.\.1\)$/;
  it.each([
    ['empty object', {}],
    ['ranking not an array', { ranking: 3 }],
    ['string winRate', { ranking: [{ race: 'echo', winRate: '0.5' }] }],
    ['winRate over 1', { ranking: [{ race: 'echo', winRate: 1.5 }] }],
    ['missing winRate', { ranking: [{ race: 'echo' }] }],
    ['non-string race', { ranking: [{ race: 3, winRate: 0.5 }] }],
    ['null', null],
  ])('rejects %s', (_n, json) => {
    expect(() => asTournament('x', json)).toThrow(msg);
  });
  it('accepts a valid two-hero ranking unchanged', () => {
    const j = {
      ranking: [
        { race: 'echo', winRate: 0.6 },
        { race: 'fiara', winRate: 0.4 },
      ],
      extra: 1,
    };
    expect(asTournament('x', j)).toBe(j);
  });
});

describe('hard-spread main', () => {
  it('returns 2 with a hard-spread: message on an unknown flag', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(main(['--bogus', 'x.json'])).toBe(2);
    expect(String(err.mock.calls[0]?.[0])).toMatch(/^hard-spread: /);
    err.mockRestore();
  });
  it('returns 2 with no inputs', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(main([])).toBe(2);
    err.mockRestore();
  });
});
