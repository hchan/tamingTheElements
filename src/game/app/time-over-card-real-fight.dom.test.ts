// @vitest-environment happy-dom
/**
 * The round card after a sudden-death round that ran out of time, in real fights: two players, rounds 1 and 2 left alone
 * (both drawn), then the third one either left alone too or settled by a single blocked blow. The sim scores it against the
 * life each hero started the round with, so the card's health must not read the same for a winner and a loser.
 */
import { characterId, Cmd, createMatch, createRenderView, RoundPhase, SimEventKind, step, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { fakeScene } from '../fx/terrain-view-testkit';
import { mountResultView } from '../hud/round-result-view';
import { LOCAL_TWO_KEY } from '../platform/local-side';
import { arcadeSetup } from './arcade-setup';

/** The fight tick of the sudden-death round Player 1 attacks on. */
const BLOW_TICK = 5;

/** Plays Lava x against Abyssor to the end of sudden death: `blow` has Player 1 attack once and Player 2 block. */
function suddenDeath(blow: boolean): { winner: number; timeOver: boolean; lines: readonly string[]; detail: string } {
  const pick = { player: characterId('lavax'), enemy: characterId('abyssor'), level: 'hard', local: true } as const;
  const world = createMatch(arcadeSetup(pick, 4));
  const view = createRenderView(world);
  const hud = fakeScene();
  (hud.scene.scale as unknown as { height: number }).height = 720;
  hud.scene.registry.set(LOCAL_TWO_KEY, true);
  const { result } = mountResultView(hud.scene, view, () => ({ reduceMotion: true }));
  let fought = 0;
  for (let i = 0; i < 40_000; i++) {
    const sudden = view.arcade()?.sudden === true;
    if (sudden && view.arcade()?.phase === RoundPhase.fight) fought++;
    const press = blow && fought === BLOW_TICK ? Cmd.primary : 0;
    const events: readonly SimEvent[] = step(world, [press, blow && fought > 0 ? Cmd.guard : 0]);
    result.consume(events);
    const end = events.find((e) => e.kind === SimEventKind.roundEnded);
    if (end && sudden) {
      const { lines } = result.state();
      return { winner: end['winner'] ?? -2, timeOver: events.some((e) => e.kind === SimEventKind.timeOver), lines, detail: result.detail() };
    }
  }
  throw new Error('no sudden-death round ended');
}

describe('the round card after sudden death ran out of time', () => {
  it('reads the same health for both when nobody was hurt', () => {
    const card = suddenDeath(false);
    expect(card).toMatchObject({ winner: -1, timeOver: true });
    expect(card.lines[0]).toBe('HEALTH LEFT  P1 10%  /  P2 10%');
    expect(card.detail).toContain('Health left: Player 1 10 percent, Player 2 10 percent.');
  });

  it('reads less for the side one blocked blow lost it for', () => {
    const card = suddenDeath(true);
    expect(card).toMatchObject({ winner: 0, timeOver: true });
    expect(card.lines[0]).toBe('HEALTH LEFT  P1 10%  /  P2 9.8%');
    expect(card.detail).toContain('Health left: Player 1 10 percent, Player 2 9.8 percent.');
  });
});
