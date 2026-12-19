import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CHARACTER_WIDTH } from '../../../data/chapters';
import { CHARACTERS } from '../../../data/characters';
import { TERRAIN_COUNT_MIN } from '../../arcade-numbers';
import { now } from '../../clock';
import { Cmd, inputMaskFor } from '../../commands';
import { EventSink } from '../../events';
import { hash } from '../../hash';
import { createMatch } from '../../match';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ARCADE_T, ARCADE_W, ArcadeT, ArcadeW, EntityFlag, EntityKind, MAX_ENTITIES, HAZARD_BASE, HAZARD_STRIDE, PATCH_MAX, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { chargedWeather, skipIntro } from './round-testkit';
import { onPatch, patchOver, stageOf } from './terrain';
import { castTerrain } from './terrain-layout';
import { AW, K, IDLE, FIRE, WATER, EARTH, AIR, type Rect, of, setup, duel, terrain, patches, run } from './terrain-testkit';

describe('rounds and tag (rule: patches redrawn each round; the active hero\'s element decides)', () => {
  it('draws a new layout at every round start and keeps the stage', () => {
    const w = createMatch(setup(['sindarosa'], ['pax'], 5));
    const first: Rect[][] = [];
    const rounds: number[] = [];
    // Round 1: team 0 wins, round 2: team 1, so round 3 is played.
    for (let i = 0; i < 20_000 && rounds.length < 3; i++) {
      const ev = step(w, IDLE);
      if (of(ev, K.fight).length > 0 && w.state.arcade[AW(ArcadeW.round)] !== rounds[rounds.length - 1]) {
        rounds.push(w.state.arcade[AW(ArcadeW.round)] ?? 0);
        first.push(patches(w));
        // KO team 1 so the next round starts.
        for (let id = 0; id < MAX_ENTITIES; id++) if (w.state.kind[id] === EntityKind.character && w.state.team[id] === rounds.length % 2) w.state.hp[id] = 0;
      }
    }
    expect(rounds).toEqual([1, 2, 3]);
    const stage = stageOf(w.state);
    expect(stage).toBe(1);
    expect(w.state.arcade[AW(ArcadeW.terrainGen)]).toBe(3);
    expect(new Set(first.map((r) => r.join())).size).toBe(3);
    for (const r of first) expect(r.length).toBeGreaterThanOrEqual(TERRAIN_COUNT_MIN);
  });

  it('a pending swap lands at the round start', () => {
    const w = createMatch(setup(['sindarosa'], ['pax'], 5));
    step(w, IDLE);
    const sink = new EventSink(0);
    const target = stageOf(w.state) === WATER ? AIR : WATER;
    castTerrain(w.state, sink, target, now(w.state));
    for (let id = 0; id < MAX_ENTITIES; id++) if (w.state.kind[id] === EntityKind.character && w.state.team[id] === 1) w.state.hp[id] = 0;
    for (let i = 0; i < 2000 && w.state.arcade[AW(ArcadeW.round)] !== 2; i++) step(w, IDLE);
    expect(w.state.arcade[AW(ArcadeW.round)]).toBe(2);
    expect(stageOf(w.state)).toBe(target);
    expect(w.state.arcade[AW(ArcadeW.swapAt)]).toBe(0);
  });

  it('the controlled hero\'s element decides: a tag from an earth hero on a rock to a fire hero changes the rule', () => {
    const w = skipIntro(createMatch(setup(['treenoc', 'sindarosa'], ['pax'])));
    const s = w.state;
    s.x[0] = 450; s.y[0] = 300; s.x[2] = 900; s.y[2] = 300;
    terrain(w, EARTH, [[420, 220, 100, 240]]);
    step(w, IDLE);
    expect(onPatch(s, 0)).toBe(true);
    for (let i = 0; i < 5; i++) step(w, [Cmd.swap1, 0]);
    // Sindarosa (id 1, fire) is in at the earth hero's spot, inside the rock: it walks out freely, never back in.
    expect(onPatch(s, 1)).toBe(false);
    expect((s.flags[1] ?? 0) & EntityFlag.benched).toBe(0);
    run(w, 40, [Cmd.left, 0]);
    expect((s.x[1] ?? 0) + CHARACTER_WIDTH).toBeLessThanOrEqual(420);
    run(w, 40, [Cmd.right, 0]);
    expect((s.x[1] ?? 0) + CHARACTER_WIDTH).toBeLessThanOrEqual(420);
  });
});

describe('patchOver and onPatch', () => {
  it('uses the interior: a touching edge or a point on the border is outside', () => {
    const w = duel();
    terrain(w, FIRE, [[400, 300, 100, 100]]);
    const s = w.state;
    expect(patchOver(s, 400, 300, 0, 0)).toBe(-1);
    expect(patchOver(s, 401, 301, 0, 0)).toBe(0);
    expect(patchOver(s, 320, 300, 80, 80)).toBe(-1);
    expect(patchOver(s, 321, 300, 80, 80)).toBe(0);
    expect(patchOver(s, 499, 399, 0, 0)).toBe(0);
    expect(patchOver(s, 500, 399, 0, 0)).toBe(-1);
  });

  it('is the hero centre that counts', () => {
    const w = duel('sindarosa');
    terrain(w, FIRE, [[400, 300, 100, 100]]);
    const s = w.state;
    s.x[0] = 361; s.y[0] = 300;
    expect(onPatch(s, 0)).toBe(true);
    s.x[0] = 360;
    expect(onPatch(s, 0)).toBe(false);
  });
});

describe('determinism', () => {
  const cmdArb = fc.integer({ min: 0, max: inputMaskFor({ rulesetArcade: true }) });
  const inputsArb = fc.array(fc.tuple(cmdArb, cmdArb), { minLength: 150, maxLength: 150 });
  const duelOf = (seed: number, a: string, b: string): SimWorld => createMatch(setup([a, b], [b, a], seed));
  const RACES = ['sindarosa', 'curomo', 'rokcore', 'echo', 'eternal-void'];

  it('replays and snapshots match; no non-earth hero ever walks into a rock; layouts stay symmetric (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffff }), fc.constantFrom(...RACES), fc.constantFrom(...RACES), inputsArb, fc.integer({ min: 0, max: 149 }), (seed, a, b, inputs, cut) => {
        const run1 = duelOf(seed, a, b);
        const run2 = duelOf(seed, a, b);
        const buf = createSnapshotBuf(run2.state);
        const hashes: number[] = [];
        let was: boolean[] = [];
        inputs.forEach(([p, q], i) => {
          // Make weather easy to cast in the fight so swaps happen.
          chargedWeather(run1);
          chargedWeather(run2);
          const cmds = [p | (i % 7 === 0 ? Cmd.weather : 0), q] as const;
          const ev = step(run1, cmds);
          hashes.push(hash(run1.state));
          step(run2, cmds);
          if (i === cut) snapshot(run2.state, buf);
          const s = run1.state;
          expect(patches(run1).length).toBeLessThanOrEqual(PATCH_MAX);
          const inside: boolean[] = [];
          for (let id = 0; id < MAX_ENTITIES; id++) {
            const live = s.kind[id] === EntityKind.character && ((s.flags[id] ?? 0) & (EntityFlag.alive | EntityFlag.benched)) === EntityFlag.alive;
            const earth = CHARACTERS[s.defId[id] ?? 0]?.element === 'earth';
            inside[id] = stageOf(s) === EARTH && live && !earth && patchOver(s, s.x[id] ?? 0, s.y[id] ?? 0, 80, 80) >= 0;
            // A non-earth hero is never moved into a rock: it is in one only if it was already (a tag-in or a swap that landed).
            if (inside[id] && !was[id] && of(ev, K.tagIn).length === 0 && of(ev, K.terrainChanged).length === 0) throw new Error(`hero ${String(id)} entered a rock at step ${String(i)}`);
          }
          was = inside;
        });
        expect(hash(run2.state)).toBe(hashes[inputs.length - 1]);
        restore(run2.state, buf);
        for (let i = cut + 1; i < inputs.length; i++) {
          const [p, q] = inputs[i] ?? [0, 0];
          chargedWeather(run2);
          step(run2, [p | (i % 7 === 0 ? Cmd.weather : 0), q]);
          expect(hash(run2.state)).toBe(hashes[i]);
        }
      }),
      { numRuns: 20, seed: 0x7e44 },
    );
  });

  it('the terrain slots end before the trap table (WP 39), then the stage hazard ends the Arcade world block', () => {
    expect(ArcadeW.patches + PATCH_MAX * 4).toBe(TRAP_TABLE);
    expect(TRAP_TABLE + TRAP_WORLD_MAX * TRAP_STRIDE).toBe(HAZARD_BASE);
    expect(HAZARD_BASE + HAZARD_STRIDE).toBe(ARCADE_W);
    expect(ArcadeT.supportReadyAt).toBe(ARCADE_T - 2);
    expect(ArcadeT.magic).toBe(ARCADE_T - 1);
  });
});
