// @vitest-environment happy-dom
// After a team fight the result cards show the heroes who finished it, not the ones picked first (team-result-cards-name-the-finishers-1230).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RoundPhase, SimEventKind, characterId, createMatch, createRenderView, step, type CharacterId } from '@core/index';
import { raceLabel } from '@ui/screens/arcade-versus';
import type { ArcadePick } from './arcade-pick';
import { resultsScreenView } from './arcade-results-view';
import { arcadeLaunch, type ArcadeResult } from './arcade-setup';

vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
beforeAll(() => { vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in tests'))); });

const c = characterId;
const trio: ArcadePick = { player: c('sindarosa'), partner: c('fiara'), partner2: c('curomo'), enemy: c('lavax'), level: 'normal' };

/** A real 3v3 match in which the `doomed` fighters (team 0 is ids 0..2, team 1 is 3..5) are knocked out as each comes into play. */
function play(pick: ArcadePick, doomed: (id: number) => boolean): ArcadeResult {
  const results: ArcadeResult[] = [];
  const l = arcadeLaunch(pick, 1, { record: false, replays: { add: () => Promise.resolve() }, onResult: (r) => results.push(r) });
  const world = createMatch(l.setup);
  const view = createRenderView(world);
  const frames = new Set<() => void>();
  const events = { on: (_e: string, f: () => void) => frames.add(f), off: (_e: string, f: () => void) => frames.delete(f), once: () => undefined };
  l.arcadeView?.({ events } as never, view, () => 0);
  for (let t = 0; t < 40_000; t++) {
    if (view.arcade()?.phase === RoundPhase.fight) {
      for (const team of [0, 1]) {
        const id = view.arcade()?.active(team) ?? -1;
        if (id >= 0 && doomed(id)) world.state.hp[id] = 0;
      }
    }
    const over = step(world, [0, 0]).find((e) => e.kind === SimEventKind.matchEnded);
    for (const f of [...frames]) f();
    if (over) {
      l.onEnd?.({ winner: over['winner'] ?? -1, activeSlot: 0, capturedIndices: [], rounds: [over['won0'] ?? 0, over['won1'] ?? 0] });
      const r = results[0];
      if (r) return r;
    }
  }
  throw new Error('the match never ended');
}

const cards = (r: ArcadeResult): (string | null)[] =>
  [...resultsScreenView(r, () => undefined, () => undefined).querySelectorAll('.matchEndName')].map((n) => n.textContent);
const lastFoe = (r: ArcadeResult): CharacterId => (r.heroes ?? []).filter((h) => h.team === 1).at(-1)?.race ?? c('lavax');

describe('team result cards', () => {
  it('a win after the first pick is knocked out shows the hero still standing, and the last foe down', () => {
    const r = play(trio, (id) => id === 0 || id >= 3);
    expect(r.outcome).toBe('win');
    expect(lastFoe(r)).not.toBe(c('lavax'));
    expect(cards(r)).toEqual([raceLabel(c('fiara')), raceLabel(lastFoe(r))]);
  });

  it('a defeat shows the player hero who went down last', () => {
    const r = play(trio, (id) => id < 3);
    expect(r.outcome).toBe('lose');
    expect(cards(r)).toEqual([raceLabel(c('curomo')), raceLabel(c('lavax'))]);
  });

  it('two players who finish with the same hero are told apart, though their first picks differed', () => {
    const local: ArcadePick = { ...trio, local: true, enemy: c('curomo'), enemyBench: [c('sindarosa'), c('fiara')] };
    const r = play(local, (id) => id === 0 || id >= 3);
    expect(r.outcome).toBe('win');
    expect(cards(r)).toEqual([`P1: ${raceLabel(c('fiara'))}`, `P2: ${raceLabel(c('fiara'))}`]);
  });
});
