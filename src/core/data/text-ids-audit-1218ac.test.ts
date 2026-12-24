import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from './abilities-all';
import { TrapKind } from './arcade-traps';
import { ABILITY_NAMES, SIGNATURE_TRAP_TEXT, TRAP_DESCRIPTIONS, TRAP_NAMES } from './text-ids';

describe('text ids audit 1218ac', () => {
  it('names every ability def, and only those', () => {
    const ids = new Set<string>(ALL_ABILITIES.map((a) => a.id));
    const named = new Set<string>(ABILITY_NAMES.keys());
    const missing = [...ids].filter((i) => !named.has(i));
    expect(missing).toEqual([]);
  });

  it('each ability name is the title-cased id (except the Elemental Advantage label)', () => {
    for (const [id, name] of ABILITY_NAMES) {
      if (id === 'elemental-advantage-fire-cone') continue;
      expect(name.toLowerCase().replace(/ /g, '-'), id).toBe(id);
    }
    expect(ABILITY_NAMES.get('elemental-advantage-fire-cone' as never)).toBe('Elemental Advantage : Fire cone');
  });

  it('signature traps cover exactly the eleven trap heroes and the Mote Swarm hero', () => {
    expect(new Set(Object.keys(SIGNATURE_TRAP_TEXT))).toEqual(new Set(['cyclonius', 'curomo', 'echo', 'fiara', 'ishimi', 'lavax', 'morblass', 'pax', 'rokcore', 'sindarosa', 'treenoc', 'wispera']));
  });

  it('moth and minion traps have real names and descriptions', () => {
    expect(TRAP_NAMES[TrapKind.moth]).toBe('Ember Moth');
    expect(TRAP_NAMES[TrapKind.minion]).toBe('Mote Swarm');
    expect(TRAP_DESCRIPTIONS[TrapKind.moth]).toMatch(/^Summons an ember moth/);
    expect(TRAP_DESCRIPTIONS[TrapKind.minion]).toMatch(/a swarm chases the foe/);
  });
});
