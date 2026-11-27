import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { COMBO_STUN_CAP_TICKS, JUGGLE_LIMIT } from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import { isFrozen } from '../../clock';
import { EventSink } from '../../events';
import { hash } from '../../hash';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ArcadeE, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import { applyStun, isStunned } from './stun';
import { E, GAME_TICK, duel } from './stun-testkit';

describe('stun properties', () => {
  it('fuzz: no stun chain passes COMBO_STUN_CAP_TICKS game ticks and juggle never passes 5, for any hit timing and base', () => {
    const hits = fc.array(fc.tuple(fc.integer({ min: 0, max: 30 }), fc.integer({ min: 1, max: 80 })), {
      minLength: 1, maxLength: 120,
    });
    fc.assert(
      fc.property(hits, (seq) => {
        const world = duel('sindarosa', 'pax');
        const s = world.state;
        const sink = new EventSink(0);
        let g = 0;
        let chainStart = -1;
        for (const [gap, base] of seq) {
          g += gap;
          s.arcade[GAME_TICK] = g;
          // Stun only ever extends, so a victim that is free at g has ended its chain.
          if (!isStunned(s, 1)) chainStart = -1;
          applyStun(world, sink, 0, 1, base);
          if (isStunned(s, 1) && chainStart < 0) chainStart = g;
          if (isStunned(s, 1)) expect((s.arcade[E(1, ArcadeE.stunUntil)] ?? 0) - chainStart).toBeLessThanOrEqual(COMBO_STUN_CAP_TICKS);
          expect(s.arcade[E(1, ArcadeE.juggle)]).toBeLessThanOrEqual(JUGGLE_LIMIT);
          expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBeLessThanOrEqual(COMBO_STUN_CAP_TICKS);
        }
      }),
      { numRuns: 200, seed: 0x57a1 },
    );
  });

  const race = fc.constantFrom(...CHARACTERS.filter((c) => c.id !== 'eternal-void').map((c) => c.id));
  const cmd = fc.integer({ min: 0, max: 0x3fff });
  const sticky = fc
    .array(fc.tuple(fc.integer({ min: 1, max: 40 }), cmd, cmd), { minLength: 1, maxLength: 12 })
    .map((runs) => runs.flatMap(([k, p, q]) => Array.from({ length: k }, (): [number, number] => [p, q])));

  it('Arcade duels: stun chains stay within COMBO_STUN_CAP_TICKS game ticks, characters stay in the arena, and replays match', () => {
    let stuns = 0;
    fc.assert(
      fc.property(race, race, sticky, fc.nat(), (a, b, inputs, cut) => {
        const play = (): number[] => {
          const world = duel(a, b);
          const s = world.state;
          const chain = new Int32Array(MAX_ENTITIES);
          return inputs.map(([p, q]) => {
            const frozen = isFrozen(s);
            step(world, [p, q]);
            for (const id of [0, 1]) {
              if (!frozen) chain[id] = isStunned(s, id) ? (chain[id] ?? 0) + 1 : 0;
              expect(chain[id]).toBeLessThanOrEqual(COMBO_STUN_CAP_TICKS);
              const x = s.x[id] ?? 0;
              const y = s.y[id] ?? 0;
              expect(x >= world.arena.x && x + (s.w[id] ?? 0) <= world.arena.x + world.arena.w).toBe(true);
              expect(y >= world.arena.y && y + (s.h[id] ?? 0) <= world.arena.y + world.arena.h).toBe(true);
            }
            if (isStunned(s, 0) || isStunned(s, 1)) stuns++;
            return hash(s);
          });
        };
        const first = play();
        expect(play()).toEqual(first);
        const k = cut % inputs.length;
        const world = duel(a, b);
        for (const [p, q] of inputs.slice(0, k)) step(world, [p, q]);
        const buf = createSnapshotBuf(world.state);
        snapshot(world.state, buf);
        for (const [p, q] of inputs.slice(k)) step(world, [p, q]);
        restore(world.state, buf);
        const again = inputs.slice(k).map(([p, q]) => {
          step(world, [p, q]);
          return hash(world.state);
        });
        expect(again).toEqual(first.slice(k));
      }),
      { numRuns: 30, seed: 0x5717 },
    );
    expect(stuns).toBeGreaterThan(100);
  });
});
