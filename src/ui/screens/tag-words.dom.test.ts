// @vitest-environment happy-dom
// The Tag words say what a swap does: the entering hero uses their first move free. For some heroes that move is a heal
// or a buff, so the words must not promise a strike.
import { describe, expect, it } from 'vitest';
import { characterId, Cmd, createMatch, DEFAULT_SIM_FLAGS, SimEventKind, step, type SimEvent } from '@core/index';
import { COMMON_EFFECT } from '../../game/platform/ability-text';
import { guideContent } from './guide';

/** Tags `hero` in next to a foe and returns the damage the foe took and whether the entrance was cast. */
function tagIn(hero: string): { lost: number; cast: boolean } {
  const w = createMatch({
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', hero].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  });
  while (!step(w, [0, 0]).some((e) => e.kind === SimEventKind.fight));
  const s = w.state;
  [s.x[0], s.y[0], s.x[2], s.y[2]] = [300, 200, 345, 200];
  const hp = s.hp[2] ?? 0;
  const events: SimEvent[] = [...step(w, [Cmd.swap1, 0])];
  for (let i = 0; i < 100; i++) events.push(...step(w, [0, 0]));
  return { lost: hp - (s.hp[2] ?? 0), cast: events.some((e) => e.kind === SimEventKind.tagIn && (e as unknown as { entrance: number }).entrance === 1) };
}

describe('Tag words', () => {
  it.each(['fiara', 'pax', 'rokcore'])('%s uses their first move on entry without striking the foe', (hero) => {
    expect(tagIn(hero)).toEqual({ lost: 0, cast: true });
  });

  it('say the first move is used, not that the team-mate strikes', () => {
    const root = document.createElement('div');
    const screen = guideContent();
    screen.mount(root);
    const cards = [...root.querySelectorAll('.guideCommon')].map((c) => c.textContent);
    screen.unmount();
    const card = cards.find((t) => t.includes(COMMON_EFFECT.tag));
    expect(card).toContain('uses their first move as they arrive, free');
    expect(card).not.toMatch(/strikes on entry/);
  });
});
