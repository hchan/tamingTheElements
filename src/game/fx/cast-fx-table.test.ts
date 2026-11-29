import { describe, expect, it } from 'vitest';
import { CAST_FX, castFollowUps, castShowsPop } from './cast-fx-table';
import { HURL_FLIGHT, ROLL_FLIGHT } from './quarrak-hit-fx';

describe('cast fx table', () => {
  it('pins the kinds in order', () => {
    expect(CAST_FX.map((e) => e.kind)).toEqual(['bite', 'spray', 'gore', 'hide', 'hurl', 'roll', 'coil', 'breath', 'skitter', 'spore', 'mend', 'lure', 'bellp', 'mote', 'pull', 'chaos', 'crimson']);
  });

  it('has unique sprites and unique even cooldown bases clear of the Heal (0/1) and Snag (2/3) keys', () => {
    expect(new Set(CAST_FX.map((e) => e.sprite)).size).toBe(CAST_FX.length);
    const bases = CAST_FX.map((e) => e.base);
    expect(new Set(bases).size).toBe(bases.length);
    const keys = CAST_FX.flatMap((e) => [e.base * 2, e.base * 2 + 1]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).toBeGreaterThanOrEqual(8);
    for (const b of bases) expect(b % 2).toBe(0);
  });

  it('shows a word only for the casts that spawn a pop', () => {
    const silent = CAST_FX.filter((e) => !castShowsPop(e.kind)).map((e) => e.kind);
    expect(silent).toEqual(['bite', 'hurl', 'roll', 'spore', 'mote', 'chaos', 'crimson']);
    for (const e of CAST_FX) if (castShowsPop(e.kind)) expect(e.word).not.toBe('');
  });

  it('schedules the roll and hurl follow-ups at the right future tick', () => {
    expect(castFollowUps('hurl')).toEqual([{ kind: 'hurlhit', delay: HURL_FLIGHT }]);
    expect(castFollowUps('roll')).toEqual([{ kind: 'rollpath', delay: 0 }, { kind: 'rollhit', delay: ROLL_FLIGHT }]);
    expect(castFollowUps('bite')).toEqual([]);
  });
});
