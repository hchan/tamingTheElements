// SIM_VERSION 191: the computer calls its partner only when the aim the partner copies is on the foe.
import { describe, expect, it } from 'vitest';
import { RoundPhase } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import type { ArcadeView } from '../agent';
import type { AssistObservation } from '../observation-assist';
import { AI_HARD } from './arcade-ai-knobs';
import { assistCall } from './arcade-assist-call';
import { fighter, view } from './arcade-test-kit';
import type { AssistKind } from '../../data/arcade-assist';

const team = { phase: 0, readyIn: 0, assistant: -1, pressPending: false };
const obs = (kind: AssistKind): AssistObservation => ({ own: team, opponent: team, canCall: true, kind });

/** The foe is due east, 400 px away; `prevCmd` is what set the caller's aim, which the assistant copies. */
const call = (kind: AssistKind, prevCmd: Command): number => {
  const hp = kind === 'heal' ? 40 : 100;
  const v = view({ assist: obs(kind), partnerPm: 900, phase: RoundPhase.fight, prevCmd }, 0, { ...fighter(200, 300), hp }, fighter(600, 300));
  return assistCall(AI_HARD, v, v.arcade as ArcadeView, 0, true);
};

describe('assist calls follow the aim the assistant will copy', () => {
  it('a held diagonal overrides the auto-face, so no directional call goes off beside the foe', () => {
    for (const held of [Cmd.up | Cmd.left, Cmd.down | Cmd.left, Cmd.up | Cmd.right, Cmd.down | Cmd.right]) {
      expect(call('projectile', held), String(held)).toBe(0);
    }
  });
  it('a straight step or no step auto-faces the foe: call', () => {
    for (const held of [0, Cmd.left, Cmd.right, Cmd.up, Cmd.down]) expect(call('projectile', held), String(held)).toBe(Cmd.assist);
  });
  it('a heal has no direction', () => {
    expect(call('heal', Cmd.up | Cmd.left)).toBe(Cmd.assist);
  });
});
