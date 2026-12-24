import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, characterId, createMatch, createRenderView, step, type SimWorld } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { RoundAnnouncer, type RoundSink } from './round-announcer';

/**
 * Moved from tests/e2e/arcade-rounds.spec.ts: the real Arcade sim's round events, through the real RoundAnnouncer, give the
 * banner and live-region words the browser spec read off the page (ROUND 1, FIGHT!, K.O. PERFECT, the result, ROUND 2,
 * a 2-2 draw into SUDDEN DEATH). Banner drawing is the view's; this pins the sim-to-words chain without a browser.
 */
interface Shown { main: string; sub: string }

function match(): { world: SimWorld; banners: Shown[]; lines: Announcement[]; run: (n: number) => void; mains: () => string[] } {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('curomo'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  const view = createRenderView(world);
  const banners: Shown[] = [];
  const lines: Announcement[] = [];
  const sink: RoundSink = { banner: (main, sub) => { banners.push({ main, sub }); }, say: (l) => { lines.push(l); } };
  const announcer = new RoundAnnouncer(sink, () => view.arcade()?.sudden === true);
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) announcer.consume(step(world, [0, 0]));
  };
  return { world, banners, lines, run, mains: () => banners.map((b) => b.main) };
}

const KO_TO_RESULT = 30 + 120;

describe('arcade round flow, sim events to banner words', () => {
  it('ROUND 1 at tick 0, FIGHT! (assertive) once the intro is over, not before', () => {
    const m = match();
    m.run(1);
    expect(m.banners[0]).toEqual({ main: 'ROUND 1', sub: '' });
    m.run(ROUND_INTRO_TICKS - 5);
    expect(m.mains()).not.toContain('FIGHT!');
    m.run(10);
    expect(m.mains()).toContain('FIGHT!');
    expect(m.lines.some((l) => l.text === 'Fight!' && l.important)).toBe(true);
  });

  it('a foe KO with the player untouched is K.O. PERFECT, then YOU WIN ROUND 1, then ROUND 2', () => {
    const m = match();
    m.run(ROUND_INTRO_TICKS + 5);
    m.world.state.hp[1] = 0;
    m.run(1);
    expect(m.banners.at(-1)).toEqual({ main: 'K.O.', sub: 'PERFECT' });
    expect(m.lines.map((l) => l.text)).toContain('K.O. You knocked out the enemy. Perfect.');
    m.run(KO_TO_RESULT);
    expect(m.banners.at(-1)).toEqual({ main: 'PERFECT', sub: 'YOU WIN ROUND 1' });
    expect(m.lines.map((l) => l.text)).toContain('You win round 1. Rounds 1 to 0.');
    m.run(70);
    expect(m.banners.at(-1)).toEqual({ main: 'ROUND 2', sub: '' });
  });

  it('two double KOs level the match 2-2 and start SUDDEN DEATH with its spoken line', () => {
    const m = match();
    m.run(ROUND_INTRO_TICKS + 5);
    for (let r = 0; r < 2; r++) {
      m.world.state.hp[0] = 0;
      m.world.state.hp[1] = 0;
      m.run(1);
      expect(m.banners.at(-1)?.main).toBe('DOUBLE K.O.');
      m.run(KO_TO_RESULT);
      expect(m.banners.at(-1)?.sub).toBe(`ROUND ${String(r + 1)} DRAW`);
      m.run(60 + ROUND_INTRO_TICKS + 5);
    }
    expect(m.mains()).toContain('SUDDEN DEATH');
    expect(m.lines.map((l) => l.text)).toContain('Sudden death. One hit may decide the match.');
  });
});
