import { describe, expect, it } from 'vitest';
import type { ObservationView } from '../../src/core/agents/agent';
import { Cmd } from '../../src/core/sim/commands';
import { makeTeamAgent } from '../../tools/sim/run-match-agents';

// Idea team-ai-walks-into-rock-1227: the tools team bot follows the app's rock rule (src/core/agents/row-step.ts).
describe('tools team bot row step', () => {
  it('walks round a rock instead of pressing into it', () => {
    // Idle heroes send nothing, so only the team step is left: just above a rock, the foe further down.
    const bot = makeTeamAgent('idle', ['morblass', 'curomo'], 'sindarosa', 2);
    const box = { w: 80, h: 80, hp: 100, maxHp: 100, flags: 1, alive: true };
    const above = {
      side: 1, tick: 0, matchSeed: 0, cooldowns: [0, 0, 0, 0],
      self: { id: 2, x: 520, y: 266, ...box }, opponent: { id: 0, x: 700, y: 560, ...box },
      arcade: { rocks: [{ x: 400, y: 350, w: 140, h: 140 }] },
    } as unknown as ObservationView;
    expect(bot.observe(above, 0)).toBe(Cmd.right);
  });
});
