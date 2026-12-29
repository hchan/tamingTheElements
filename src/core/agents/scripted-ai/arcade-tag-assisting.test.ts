// SIM_VERSION 191: the computer does not press a Tag the sim would refuse.
import { describe, expect, it } from 'vitest';
import { RoundPhase } from '../../data/arcade';
import { Cmd } from '../../sim/commands';
import type { AssistObservation } from '../observation-assist';
import { ArcadeTactics } from './arcade';
import { AI_HARD, AI_NORMAL } from './arcade-ai-knobs';
import { fighter, view } from './arcade-test-kit';

const idle = { phase: 0, readyIn: 0, assistant: -1, pressPending: false };
const obs = (phase: number): AssistObservation => ({ own: { ...idle, phase }, opponent: idle, canCall: false, kind: 'projectile' });

describe('the computer does not press tag while its own assist is on screen (the sim refuses it)', () => {
  it('a low hero with a healthy partner: tag when the assist is away, none while it is out', () => {
    for (const level of [AI_NORMAL, AI_HARD] as const) {
      const low = { ...fighter(200, 300), hp: 20 };
      const at = (phase: number): number =>
        new ArcadeTactics(level).apply(view({ partnerPm: 900, phase: RoundPhase.fight, assist: obs(phase) }, 10, low), 0) & (Cmd.swap1 | Cmd.swap2);
      expect(at(0), String(level)).toBe(Cmd.swap1);
      expect(at(1), String(level)).toBe(0);
      expect(at(2), String(level)).toBe(0);
    }
  });
});
