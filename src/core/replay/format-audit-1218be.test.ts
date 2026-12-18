import { describe, expect, it } from 'vitest';
import type { CharacterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS, encodeFlags } from '../flags';
import type { MatchSetup } from '../sim/match';
import { headerFromSetup, isCheatHeader, parseReplay, serializeReplay, setupFromHeader, type ReplayFile } from './format';

const setup: MatchSetup = {
  simVersion: 4,
  seed: 99,
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
  chapter: 2,
  difficulty: 1.5,
  p1: [{ character: 'curomo' as CharacterId, xp: 12, lifePm: 500, assist: 1 }, { character: 'dummy' as CharacterId, xp: 3 }],
  p2: [{ character: 'dummy' as CharacterId, xp: 7, assist: 0 }],
};

describe('replay format audit', () => {
  it('headerFromSetup copies every field and keeps optional keys only when defined', () => {
    const h = headerFromSetup(setup, 321);
    expect(h.simVersion).toBe(4);
    expect(h.seed).toBe(99);
    expect(h.flags).toBe(encodeFlags(setup.flags));
    expect(h.tickCount).toBe(321);
    expect(h.setup.chapter).toBe(2);
    expect(h.setup.difficulty).toBe(1.5);
    expect(h.setup.p1[0]).toEqual({ character: 'curomo', xp: 12, lifePm: 500, assist: 1 });
    expect(Object.keys(h.setup.p1[1] as object)).toEqual(['character', 'xp']);
    expect(h.setup.p2[0]).toEqual({ character: 'dummy', xp: 7, assist: 0 });
    expect('cheats' in h).toBe(false);
    expect(headerFromSetup(setup, 1, true).cheats).toBe(true);
    expect('cheats' in headerFromSetup(setup, 1, false)).toBe(false);
  });

  it('setupFromHeader inverts headerFromSetup, including zero-valued optional fields', () => {
    const zero: MatchSetup = { ...setup, p1: [{ character: 'curomo' as CharacterId, xp: 0, lifePm: 0, assist: 0 }] };
    expect(setupFromHeader(headerFromSetup(setup, 10))).toEqual(setup);
    const back = setupFromHeader(headerFromSetup(zero, 10));
    expect(back).toEqual(zero);
    expect(Object.keys(back.p1[0] as object).sort((a, b) => (a < b ? -1 : 1))).toEqual(['assist', 'character', 'lifePm', 'xp']);
  });

  it('isCheatHeader is true for explicit cheats or tester flags only', () => {
    const f = encodeFlags(DEFAULT_SIM_FLAGS);
    expect(isCheatHeader({ flags: f })).toBe(false);
    expect(isCheatHeader({ flags: f, cheats: false })).toBe(false);
    expect(isCheatHeader({ flags: f, cheats: true })).toBe(true);
    expect(isCheatHeader({ flags: encodeFlags({ ...DEFAULT_SIM_FLAGS, testerCapture: true }) })).toBe(true);
    expect(isCheatHeader({ flags: encodeFlags({ ...DEFAULT_SIM_FLAGS, rulesetArcade: true }) })).toBe(false);
  });

  it('parseReplay round-trips and rejects each missing or mistyped piece', () => {
    const file: ReplayFile = { header: headerFromSetup(setup, 2), inputs: [[0, 2], [1, 2]], hashes: [5], finalHash: 0 };
    expect(parseReplay(serializeReplay(file))).toEqual(file);
    const j = (o: Record<string, unknown>): string => JSON.stringify({ ...file, ...o });
    expect(() => parseReplay(j({ header: undefined }))).toThrow('malformed replay file');
    expect(() => parseReplay(j({ inputs: [[0, 2]] }))).toThrow('malformed replay file');
    expect(() => parseReplay(j({ inputs: [[0, 2], [1, 2], [1, 2]] }))).toThrow('malformed replay file');
    expect(() => parseReplay(j({ hashes: 'x' }))).toThrow('malformed replay file');
    expect(() => parseReplay(j({ finalHash: '0' }))).toThrow('malformed replay file');
    expect(parseReplay(j({ hashes: [], finalHash: 0 })).finalHash).toBe(0);
  });
});
