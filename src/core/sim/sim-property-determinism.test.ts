import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { collectCommands, type Agent } from '../agents/agent';
import { RandomBot } from '../agents/random-bot';
import { ARCADE_CMD_BITS, Cmd, CMD_RESERVED_MASK, inputMaskFor, type Command } from './commands';
import { hash } from './hash';
import { createMatch } from './match';
import { restore, snapshot, createSnapshotBuf } from './snapshot';
import { step } from './step';
import { MAX_TICKS, FC, setupArb, inputsArb, runInputs } from './sim-property-kit';
describe('sim properties: determinism', () => {
  it('same seed and commands give the same hashes and events', () => {
    fc.assert(
      fc.property(setupArb, inputsArb, (setup, inputs) => {
        const a = runInputs(setup, inputs, false);
        const b = runInputs(setup, inputs, false);
        expect(b.hashes).toEqual(a.hashes);
        expect(b.events).toEqual(a.events);
      }),
      FC,
    );
  });

  it('different match seeds start from different states', () => {
    fc.assert(
      fc.property(setupArb, fc.integer({ min: 1, max: 0xffff }), (setup, delta) => {
        const other = { ...setup, seed: (setup.seed + delta) >>> 0 };
        expect(hash(createMatch(other).state)).not.toBe(hash(createMatch(setup).state));
      }),
      FC,
    );
  });

  it('snapshot then restore mid-run does not change the future', () => {
    fc.assert(
      fc.property(
        setupArb,
        inputsArb,
        fc.nat(),
        fc.integer({ min: 1, max: 8 }),
        (setup, inputs, at, depth) => {
          const cut = at % inputs.length;
          const world = createMatch(setup);
          const buf = createSnapshotBuf(world.state);
          const tail = inputs.slice(cut, cut + 60);
          for (const [a, b] of inputs.slice(0, cut)) step(world, [a, b]);
          const h0 = hash(world.state);
          snapshot(world.state, buf);
          const first = tail.map(([a, b]) => {
            step(world, [a, b]);
            return hash(world.state);
          });
          restore(world.state, buf);
          expect(hash(world.state)).toBe(h0);
          const again = tail.map(([a, b]) => {
            step(world, [a, b]);
            return hash(world.state);
          });
          expect(again).toEqual(first);

          // Rollback of 1..8 ticks: re-simulating the same inputs reproduces the original hashes.
          const n = Math.min(depth, first.length);
          restore(world.state, buf);
          for (const [a, b] of tail.slice(0, n)) step(world, [a, b]);
          expect(hash(world.state)).toBe(n === 0 ? h0 : first[n - 1]);
        },
      ),
      FC,
    );
  });

  it('a restored copy in a fresh world matches the original', () => {
    fc.assert(
      fc.property(setupArb, inputsArb, (setup, inputs) => {
        const a = createMatch(setup);
        const b = createMatch(setup);
        const half = inputs.length >> 1;
        for (const [x, y] of inputs.slice(0, half)) step(a, [x, y]);
        const buf = createSnapshotBuf(a.state);
        snapshot(a.state, buf);
        restore(b.state, buf);
        expect(hash(b.state)).toBe(hash(a.state));
        for (const [x, y] of inputs.slice(half)) {
          step(a, [x, y]);
          step(b, [x, y]);
        }
        expect(hash(b.state)).toBe(hash(a.state));
      }),
      FC,
    );
  });

  it('bot matches are reproducible, and restoring mid-run then replaying the recorded commands matches', () => {
    fc.assert(
      fc.property(setupArb, fc.integer({ min: 1, max: MAX_TICKS - 1 }), (setup, cut) => {
        const play = (): {
          final: number;
          cmds: [Command, Command][];
          mid: ReturnType<typeof createSnapshotBuf>;
        } => {
          const world = createMatch(setup);
          const bots: readonly [Agent, Agent] = [new RandomBot('r0'), new RandomBot('r1')];
          const mid = createSnapshotBuf(world.state);
          const cmds: [Command, Command][] = [];
          for (let t = 0; t < MAX_TICKS; t++) {
            if (t === cut) snapshot(world.state, mid);
            const c = collectCommands(world, bots);
            cmds.push(c);
            step(world, c);
          }
          return { final: hash(world.state), cmds, mid };
        };
        const a = play();
        const b = play();
        expect(b.final).toBe(a.final);
        expect(b.cmds).toEqual(a.cmds);
        const world = createMatch(setup);
        restore(world.state, a.mid);
        for (const c of a.cmds.slice(cut)) step(world, c);
        expect(hash(world.state)).toBe(a.final);
      }),
      FC,
    );
  });
});

describe('sim properties: command constants', () => {
  it('Classic command bits do not overlap the reserved mask; Arcade bits are Arcade-only', () => {
    const { super: superBit, dash, guard, weather, charge, run, assist, ...classic } = Cmd;
    const all = Object.values(classic).reduce<Command>((m, b) => m | b, 0);
    expect(all & CMD_RESERVED_MASK).toBe(0);
    for (const bit of [superBit, dash, guard, weather, charge, run]) {
      expect(bit & ARCADE_CMD_BITS).toBe(bit);
      expect(bit & inputMaskFor({ rulesetArcade: false })).toBe(0);
      expect(bit & inputMaskFor({ rulesetArcade: true })).toBe(bit);
    }
    // Bit 17 (assist) is outside ARCADE_CMD_BITS: only Arcade with the flag yAssist accepts it.
    expect(assist & CMD_RESERVED_MASK).toBe(assist);
    expect(assist & ARCADE_CMD_BITS).toBe(0);
    expect(assist & inputMaskFor({ rulesetArcade: true })).toBe(0);
    expect(assist & inputMaskFor({ rulesetArcade: false, yAssist: true })).toBe(0);
    expect(assist & inputMaskFor({ rulesetArcade: true, yAssist: true })).toBe(assist);
  });
});
