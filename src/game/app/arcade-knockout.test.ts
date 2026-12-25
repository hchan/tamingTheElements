import { describe, expect, it, vi } from 'vitest';
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
import { RoundPhase, SimEventKind, TICK_MS, characterId, createMatch, createRenderView, step } from '@core/index';
import type { ArcadePick } from './arcade-pick';
import { arcadeLaunch, type ArcadeResult } from './arcade-setup';

/** Which match endings count as a knockout of the loser (only those may show knockout art on the results screen). */
const solo: ArcadePick = { player: characterId('sindarosa'), enemy: characterId('pax'), level: 'normal' };
const trio: ArcadePick = { ...solo, partner: characterId('fiara'), partner2: characterId('curomo'), enemy: characterId('lavax') };

type Listener = (t: number, d: number) => void;

function launch(pick: ArcadePick, aiConcede = false) {
  const results: ArcadeResult[] = [];
  const frames = new Set<Listener>();
  const l = arcadeLaunch(pick, 1, { record: false, replays: { add: () => Promise.resolve() }, onResult: (r) => results.push(r), aiConcede });
  const world = createMatch(l.setup);
  const view = createRenderView(world);
  const events = { on: (_e: string, f: Listener) => frames.add(f), off: (_e: string, f: Listener) => frames.delete(f), once: () => undefined };
  l.arcadeView?.({ events } as never, view, () => 0);
  const frame = (ms: number): void => { for (const f of [...frames]) f(0, ms); };
  return { l, world, view, results, frame };
}

/**
 * A real match played to `matchEnded`, both sides idle. During every fight, team `loser` is either wiped out (`knockout`),
 * held at half life (`timeover`), or has only its first hero wiped out (`partial`, then time runs out).
 */
function play(pick: ArcadePick, how: 'knockout' | 'timeover' | 'partial', loser: 0 | 1): ArcadeResult {
  const { l, world, view, results } = launch(pick);
  const first = loser === 0 ? 0 : l.setup.p1.length;
  for (let t = 0; t < 40_000; t++) {
    if (view.arcade()?.phase === RoundPhase.fight) {
      view.forEachCharacter((c) => {
        if (c.team !== loser) return;
        if (how === 'knockout' || (how === 'partial' && c.id === first)) world.state.hp[c.id] = 0;
        else if (c.hp > c.maxHp / 2) world.state.hp[c.id] = Math.floor(c.maxHp / 2);
      });
    }
    const over = step(world, [0, 0]).find((e) => e.kind === SimEventKind.matchEnded);
    if (over) {
      l.onEnd?.({ winner: over['winner'] ?? -1, activeSlot: 0, capturedIndices: [], rounds: [over['won0'] ?? 0, over['won1'] ?? 0] });
      const r = results[0];
      if (r) return r;
    }
  }
  throw new Error('the match never ended');
}

describe.each<[string, ArcadePick]>([['1v1', solo], ['3v3', trio]])('knockout endings, %s (gamepad-third-hero-and-knockout-art-1224)', (_size, pick) => {
  it.each<[0 | 1, ArcadeResult['outcome']]>([[1, 'win'], [0, 'lose']])('every hero of team %i wiped out: a %s by knockout', (loser, outcome) => {
    expect(play(pick, 'knockout', loser)).toMatchObject({ outcome, knockout: true });
  });

  it.each<[0 | 1, ArcadeResult['outcome']]>([[1, 'win'], [0, 'lose']])('time runs out with team %i behind: a %s, no knockout', (loser, outcome) => {
    const r = play(pick, 'timeover', loser);
    expect(r.outcome).toBe(outcome);
    expect(r.knockout).toBeUndefined();
  });

  it('giving up is a loss without a knockout', () => {
    const { l, results } = launch(pick);
    l.onConcede?.();
    expect(results).toHaveLength(1);
    expect(results[0]?.outcome).toBe('lose');
    expect(results[0]?.knockout).toBeUndefined();
  });

  it('the computer conceding is a win without a knockout', () => {
    const { world, view, results, frame } = launch(pick, true);
    for (let t = 0; t < 200; t++) step(world, [0, 0]);
    // Deciding round: Player 1 one win up, the computer nearly gone but still standing.
    const arcade = view.arcade();
    expect(arcade).toBeDefined();
    vi.spyOn(view, 'arcade').mockReturnValue({ ...arcade, round: 3, sudden: false, roundsWon: [1, 0] } as never);
    view.forEachCharacter((c) => { if (c.team === 1) world.state.hp[c.id] = 1; });
    // The computer counts sim ticks, so each one-second frame moves the clock on a second.
    let now = view.tick;
    vi.spyOn(view, 'tick', 'get').mockImplementation(() => now);
    for (let i = 0; i < 20; i++) {
      now += 1000 / TICK_MS;
      frame(1000);
    }
    expect(results).toHaveLength(1);
    expect(results[0]?.outcome).toBe('win');
    expect(results[0]?.knockout).toBeUndefined();
  });
});

describe('a team match ending on time with some heroes down', () => {
  it('is no knockout while one hero of the loser still stands', () => {
    const r = play(trio, 'partial', 1);
    expect(r.outcome).toBe('win');
    expect(r.heroes?.filter((h) => h.team === 1 && h.pct === 0)).toHaveLength(1);
    expect(r.knockout).toBeUndefined();
  });
});
