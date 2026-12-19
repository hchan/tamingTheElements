import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../../data/abilities-all';
import { getCharacter } from '../../data/characters';
import { characterId } from '../../data/ids';
import type { AbilityDef } from '../../data/types';
import { Cmd } from '../../sim/commands';
import type { FighterView, ObservationView } from '../agent';
import { attackAbilityOf, kitKindOf, ScriptedAI, scriptedProfileFor, type ScriptedProfile } from './index';

/** Mutation-survivor pins for scripted-ai/index.ts: ability mapping, kit roles, facing override and arena walls. */

const defOf = (id: string): AbilityDef => {
  const def = ALL_ABILITIES.find((d) => d.id === id);
  if (def === undefined) throw new Error(`no ability ${id}`);
  return def;
};
const profileOf = (self: string, opp: string): ScriptedProfile =>
  scriptedProfileFor(getCharacter(characterId(self)), getCharacter(characterId(opp)));

function fighter(x: number, y: number, flags = 1): FighterView {
  return { id: 0, x, y, w: 80, h: 80, hp: 100, maxHp: 100, flags, alive: true };
}
function view(self: FighterView, opponent: FighterView, cooldowns = [0, 0, 0, 0], tick = 0): ObservationView {
  return { side: 1, tick, self, opponent, cooldowns, matchSeed: 0 };
}

describe('attackAbilityOf', () => {
  it('maps explosion melees (ground-shock, hurricane) to the explosion reach with their size', () => {
    expect(attackAbilityOf(defOf('ground-shock'))).toEqual({ type: 'melee', maxActive: 1, w: 240, h: 240, reach: 'explosion' });
    expect(attackAbilityOf(defOf('hurricane'))).toMatchObject({ type: 'melee', w: 240, h: 240, reach: 'explosion' });
  });

  it('maps a non-explosion melee to the directional reach', () => {
    expect(attackAbilityOf(defOf('strangling-branches'))).toMatchObject({ type: 'melee', reach: 'directional' });
  });

  it('a melee without a size gets zero reach, and a centred melee is an explosion', () => {
    expect(attackAbilityOf({ id: 'nosize', kind: 'melee', maxActive: 1 } as unknown as AbilityDef)).toEqual({
      type: 'melee',
      maxActive: 1,
      w: 0,
      h: 0,
      reach: 'directional',
    });
    expect(attackAbilityOf({ id: 'burst', kind: 'melee', maxActive: 1, centred: true } as unknown as AbilityDef)).toMatchObject({
      reach: 'explosion',
    });
  });

  it('non-melee kinds carry no size', () => {
    expect(attackAbilityOf(defOf('fire-heal'))).toEqual({ type: 'heal', maxActive: defOf('fire-heal').maxActive });
  });
});

describe('kitKindOf', () => {
  it('assigns each Arcade kit role', () => {
    expect(kitKindOf(undefined)).toBe('none');
    expect(kitKindOf(defOf('bell-pulse'))).toBe('omni');
    expect(kitKindOf(defOf('cinder-spray'))).toBe('omni');
    expect(kitKindOf(defOf('fire-heal'))).toBe('heal');
    expect(kitKindOf(defOf('skitter'))).toBe('hop');
    expect(kitKindOf(defOf('molten-hide'))).toBe('hide');
    expect(kitKindOf(defOf('fire-blast'))).toBe('none');
  });

  it('scriptedProfileFor puts the slot roles in order', () => {
    expect(profileOf('kindrel', 'pax').kit).toEqual(['none', 'omni']);
    expect(profileOf('brazgor', 'pax').kit).toEqual(['none', 'hide']);
    expect(profileOf('zephra', 'pax').kit).toEqual(['none', 'hop']);
    expect(profileOf('hyalia', 'pax').kit).toEqual(['none', 'omni']);
    expect(profileOf('fiara', 'pax').kit).toEqual(['heal', 'none']);
  });
});

describe('scriptedProfileFor element disadvantage', () => {
  it('is unfavourable only when the own element loses to the opponent', () => {
    expect(profileOf('sindarosa', 'curomo').unfavourable).toBe(true); // fire vs water
    expect(profileOf('curomo', 'sindarosa').unfavourable).toBe(false); // water beats fire
    expect(profileOf('sindarosa', 'lavax').unfavourable).toBe(false); // same element
  });
});

describe('shot facing overrides the retreat movement', () => {
  // A melee opponent makes a ready shooter retreat while firing, so movement and facing can disagree.
  const base = profileOf('sindarosa', 'pax');
  const retreating: ScriptedProfile = { ...base, targetMelee: true };

  it('faces east: the left retreat bit is dropped, right set', () => {
    // Target slightly east on the same row: facing east, retreat steps left.
    const cmd = new ScriptedAI(retreating).observe(view(fighter(500, 300), fighter(510, 310)));
    expect(cmd & Cmd.primary).toBe(Cmd.primary);
    expect(cmd & Cmd.right).toBe(Cmd.right);
    expect(cmd & Cmd.left).toBe(0);
  });

  it('faces west: the right retreat bit is dropped, left set', () => {
    const cmd = new ScriptedAI(retreating).observe(view(fighter(500, 300), fighter(460, 310)));
    expect(cmd & Cmd.primary).toBe(Cmd.primary);
    expect(cmd & Cmd.left).toBe(Cmd.left);
    expect(cmd & Cmd.right).toBe(0);
  });

  it('faces north: only up survives (no down, no horizontal)', () => {
    // Target above and slightly right: retreat goes down and left.
    const cmd = new ScriptedAI(retreating).observe(view(fighter(500, 400), fighter(510, 300)));
    expect(cmd & Cmd.primary).toBe(Cmd.primary);
    expect(cmd & (Cmd.up | Cmd.down | Cmd.left | Cmd.right)).toBe(Cmd.up);
  });

  it('faces south: only down survives (no up, no horizontal)', () => {
    const cmd = new ScriptedAI(retreating).observe(view(fighter(500, 300), fighter(510, 400)));
    expect(cmd & Cmd.primary).toBe(Cmd.primary);
    expect(cmd & (Cmd.up | Cmd.down | Cmd.left | Cmd.right)).toBe(Cmd.down);
  });
});

describe('retreat is bounded by the arena (x 0..1280, y 100..720), speed 7', () => {
  const blast = profileOf('sindarosa', 'treenoc');
  const cooling = [10, 0, 0, 0];
  const go = (self: FighterView, target: FighterView): number => new ScriptedAI(blast).observe(view(self, target, cooling));

  it('left wall: a step ending exactly on the wall is allowed, one past is refused', () => {
    expect(go(fighter(7, 300), fighter(300, 300)) & Cmd.left).toBe(Cmd.left);
    expect(go(fighter(6, 300), fighter(300, 300)) & Cmd.left).toBe(0);
  });

  it('right wall', () => {
    expect(go(fighter(1193, 300), fighter(300, 300)) & Cmd.right).toBe(Cmd.right);
    expect(go(fighter(1194, 300), fighter(300, 300)) & Cmd.right).toBe(0);
  });

  it('top wall', () => {
    expect(go(fighter(500, 107), fighter(500, 500)) & Cmd.up).toBe(Cmd.up);
    expect(go(fighter(500, 106), fighter(500, 500)) & Cmd.up).toBe(0);
  });

  it('bottom wall', () => {
    expect(go(fighter(500, 633), fighter(500, 200)) & Cmd.down).toBe(Cmd.down);
    expect(go(fighter(500, 634), fighter(500, 200)) & Cmd.down).toBe(0);
  });

  it('chasing is never bounded', () => {
    const ready = new ScriptedAI(blast).observe(view(fighter(2, 300), fighter(-300, 300)));
    expect(ready & Cmd.left).toBe(Cmd.left);
  });
});

describe('readiness and the random step-off', () => {
  const blast = profileOf('sindarosa', 'treenoc');

  it('a primary with live count equal to maxActive is not ready: the shooter retreats', () => {
    const cmd = new ScriptedAI(blast, { activeCount: () => 2 }).observe(view(fighter(500, 300), fighter(900, 500)));
    expect(cmd & Cmd.left).toBe(Cmd.left);
    expect(cmd & Cmd.up).toBe(Cmd.up);
    const below = new ScriptedAI(blast, { activeCount: () => 1 }).observe(view(fighter(500, 300), fighter(900, 500)));
    expect(below & Cmd.right).toBe(Cmd.right);
  });

  it('the step-off draw happens when a step lands exactly on the target (speed 7), not at distance 1', () => {
    const reads = (dx: number): number => {
      let n = 0;
      const v = {
        side: 1 as const,
        tick: 0,
        self: fighter(500, 300),
        opponent: fighter(500 + dx, 900),
        cooldowns: [0, 0, 0, 0],
        get matchSeed(): number {
          n++;
          return 0;
        },
      };
      new ScriptedAI(blast).observe(v);
      return n;
    };
    expect(reads(7)).toBeGreaterThan(0);
    expect(reads(1)).toBe(0);
  });
});
