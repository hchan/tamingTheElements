// @vitest-environment happy-dom
/**
 * The match card's DAMAGE line against real fights: the computer plays both sides, every tick is fed to the card as the Arena
 * does, and the truth is the health each fighter actually lost. A killing blow's overkill is not health lost; burns, the chip
 * through a block and hazards are. Trap drips, clashes and Apocalypse raise no damage event, so the card may run a little low.
 */
import {
  characterId, collectCommands, createMatch, createRenderView, SimEventKind, step, type Agent, type SimEvent,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { fakeScene } from '../fx/terrain-view-testkit';
import { mountResultView } from '../hud/round-result-view';
import { LOCAL_TWO_KEY } from '../platform/local-side';
import type { ArcadePick } from './arcade-pick';
import { arcadeBot, arcadeSetup } from './arcade-setup';

const c = characterId;
/** The share of the real loss the silent sources (no damage event) may leave out. */
const SILENT_SHARE = 0.05; // was 0.03: trap drips raise no damage event, and the overkill fight has more of them since SIM_VERSION 189 (328 shown of 343 lost)

/** Plays `pick` to the end; the card's lines and the health each team really lost. */
function play(pick: ArcadePick, seed: number): { lines: readonly string[]; lost: readonly [number, number] } {
  const setup = arcadeSetup(pick, seed);
  const world = createMatch(setup);
  const view = createRenderView(world);
  const hud = fakeScene();
  (hud.scene.scale as unknown as { height: number }).height = 720;
  if (pick.local) hud.scene.registry.set(LOCAL_TWO_KEY, true);
  const { result } = mountResultView(hud.scene, view, () => ({ reduceMotion: true }));
  const agents: [Agent, Agent] = [arcadeBot(setup, 0, 2), arcadeBot(setup, 1, 2)];
  const heroes = (): { id: number; team: number; hp: number }[] => {
    const out: { id: number; team: number; hp: number }[] = [];
    view.forEachCharacter((h) => { out.push({ id: h.id, team: h.team, hp: Math.max(0, h.hp) }); });
    return out;
  };
  const lost: [number, number] = [0, 0];
  for (let i = 0; i < 40_000; i++) {
    const before = heroes();
    const events: readonly SimEvent[] = step(world, collectCommands(world, agents));
    result.consume(events);
    // A new round refills everyone: that tick is no loss.
    if (!events.some((e) => e.kind === SimEventKind.roundStarted)) {
      // A mending pulse on the tick of a blow hides that much of the loss, so it is added back.
      const mended = (id: number): number => events.reduce((t, e) => t + (e.kind === SimEventKind.otPulse && e.id === id && e.heal === 1 ? (e.amount ?? 0) : 0), 0);
      for (const [n, h] of heroes().entries()) lost[h.team === 0 ? 0 : 1] += Math.max(0, (before[n]?.hp ?? 0) - h.hp + mended(h.id));
    }
    if (events.some((e) => e.kind === SimEventKind.matchEnded)) return { lines: result.state().lines, lost };
  }
  throw new Error('the match did not end');
}

const near = (shown: number, real: number): void => {
  expect(shown).toBeGreaterThanOrEqual(Math.floor(real * (1 - SILENT_SHARE)));
  expect(shown).toBeLessThanOrEqual(Math.ceil(real));
};

describe('the match card damage is the health really lost', () => {
  it.each([
    ['a knockout with overkill', { player: c('curomo'), enemy: c('lavax'), level: 'hard' }, 11],
    ['blocked blows', { player: c('morblass'), enemy: c('wispera'), level: 'hard' }, 5],
    ['a team fight', { player: c('sindarosa'), partner: c('curomo'), enemy: c('lavax'), level: 'hard' }, 7],
  ] as const)('%s', (_name, pick, seed) => {
    const { lines, lost } = play(pick, seed);
    const [, dealt, taken] = /DAMAGE (\d+) DEALT {2}\/ {2}(\d+) TAKEN/.exec(lines.join('\n')) ?? [];
    near(Number(dealt), lost[1]);
    near(Number(taken), lost[0]);
  });

  it('two players at one screen each read what the other lost', () => {
    const { lines, lost } = play({ player: c('glimmaw'), enemy: c('nykra'), level: 'hard', local: true }, 4);
    const [, one, two] = /DAMAGE DEALT {2}P1 (\d+) {2}\/ {2}P2 (\d+)/.exec(lines.join('\n')) ?? [];
    near(Number(one), lost[1]);
    near(Number(two), lost[0]);
  });
});
