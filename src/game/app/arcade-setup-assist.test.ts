import { describe, expect, it } from 'vitest';
import { ASSIST_ENABLED, ASSIST_VARIANTS, characterId } from '@core/index';
import { parsePick, type ArcadePick } from './arcade-pick';
import { arcadeSetup, assistPicks } from './arcade-setup';

const base: ArcadePick = { player: characterId('fiara'), enemy: characterId('pax'), level: 'normal', partner: characterId('curomo') };

describe('arcade setup assist roster field', () => {
  it('sets nothing while ASSIST_ENABLED is false (the real default)', () => {
    expect(ASSIST_ENABLED).toBe(false);
    const s = arcadeSetup({ ...base, assist: [1, 1] }, 7);
    for (const m of [...s.p1, ...s.p2]) expect('assist' in m).toBe(false);
  });
  it('sets the yAssist flag only when assists are on', () => {
    expect(arcadeSetup(base, 7).flags.yAssist).toBe(false);
    expect(arcadeSetup(base, 7, false, true).flags.yAssist).toBe(true);
  });
  it('carries the picked variant for Player 1 when on, alpha when absent or missing', () => {
    const s = arcadeSetup({ ...base, assist: [1] }, 7, false, true);
    expect(s.p1.map((m) => m.assist)).toEqual([1, 0]);
    const n = ASSIST_VARIANTS.get('fiara')?.length ?? 0;
    const none = arcadeSetup({ ...base, assist: [n === 3 ? 0 : 2] }, 7, false, true);
    expect(none.p1[0]?.assist).toBe(0);
  });
  it('AI pick is deterministic from the seed and always alpha on Easy', () => {
    const a = arcadeSetup(base, 99, false, true);
    expect(arcadeSetup(base, 99, false, true).p2).toEqual(a.p2);
    for (let seed = 0; seed < 40; seed++) {
      const e = arcadeSetup({ ...base, level: 'easy' }, seed, false, true);
      expect(e.p2.every((m) => m.assist === 0)).toBe(true);
      for (const m of arcadeSetup(base, seed, false, true).p2) expect(m.assist).toBeLessThan(ASSIST_VARIANTS.get(m.character)?.length ?? 1);
    }
    const seen = new Set<number | undefined>();
    for (let seed = 0; seed < 60; seed++) seen.add(arcadeSetup(base, seed, false, true).p2[0]?.assist);
    expect(seen.size).toBeGreaterThan(1);
  });
  it('local two-player gives Player 2 alpha', () => {
    const r = assistPicks({ ...base, local: true }, 5, [characterId('fiara')], [characterId('pax')]);
    expect(r.p2).toEqual([0]);
  });
  it('parsePick reads the chip fields and drops all-alpha', () => {
    const f = { player: 'fiara', enemy: 'pax', level: 'normal', size: '2', partner: 'curomo' };
    expect(parsePick({ ...f, assistLead: '1', assistPartner: '2' }).assist).toEqual([1, 2]);
    expect(parsePick({ ...f, assistLead: '0' }).assist).toBeUndefined();
    expect(parsePick({ ...f, assistLead: '2' }).assist).toHaveLength(2);
  });
});
