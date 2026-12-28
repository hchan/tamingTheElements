import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { createObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_NORMAL, ZONER } from './arcade-ai';
import * as devil from './arcade-devil';
import * as flutter from './arcade-flutter';
import * as lava from './arcade-lava';
import * as leech from './arcade-leech';
import * as maw from './arcade-maw';
import * as minion from './arcade-minion';
import * as shell from './arcade-shell';
import * as slime from './arcade-slime';
import { SETUP } from './arcade-test-kit';
import * as tusks from './arcade-tusks';
import * as urchin from './arcade-urchin';

// Wiring proof: every dark trap rule must be called by ArcadeTactics (arcade.ts) with its owner hero, and a `true` answer must
// become a plant command. The flags are module consts ScriptedAI cannot reach, so each `<x>PlantWanted` export is spied
// (vitest spies the module namespace, which is the binding arcade.ts imports; no src edit needed).
type Wanted = (...args: never[]) => boolean;
interface Rule { name: string; owner: string; spy: () => MockInstance<Wanted>; live?: boolean; gap?: number }
const on = <M extends object>(mod: M, fn: keyof M & string): Rule['spy'] =>
  () => vi.spyOn(mod as Record<string, Wanted>, fn);

const RULES: Rule[] = [
  { name: 'shell', owner: 'rokcore', spy: on(shell, 'shellPlantWanted'), live: true }, // live since SIM_VERSION 177
  { name: 'lava', owner: 'lavax', spy: on(lava, 'lavaPlantWanted') },
  { name: 'maw', owner: 'sindarosa', spy: on(maw, 'mawPlantWanted'), live: true, gap: 110 }, // live since SIM_VERSION 162,
  { name: 'slime', owner: 'ishimi', spy: on(slime, 'slimePlantWanted') },
  { name: 'leech', owner: 'curomo', spy: on(leech, 'leechPlantWanted') },
  { name: 'urchin', owner: 'morblass', spy: on(urchin, 'urchinPlantWanted'), live: true, gap: 110 }, // live since SIM_VERSION 163
  { name: 'flutter', owner: 'fiara', spy: on(flutter, 'flutterPlantWanted'), live: true }, // live since SIM_VERSION 156
  { name: 'tusks', owner: 'pax', spy: on(tusks, 'tusksPlantWanted'), live: true, gap: 130 }, // live since SIM_VERSION 161; gap inside the tusk band since 185 (buff walk)
  { name: 'devil', owner: 'cyclonius', spy: on(devil, 'devilPlantWanted'), live: true, gap: 160 }, // live since SIM_VERSION 169
  { name: 'minion', owner: 'fiara', spy: on(minion, 'minionPlantWanted') },
];
const TICKS = 60;

afterEach(() => { vi.restoreAllMocks(); });

/** Side 0 (the owner, AI) vs a different hero on the same row, `gap` px to the right (default 300); the foe fires every other tick. Returns the AI's plant count. */
function duel(owner: string, gap = 300): number {
  const foe = owner === 'lavax' ? 'rokcore' : 'lavax';
  const w = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId(owner), xp: 1 }],
    p2: [{ character: characterId(foe), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 200; s.y[0] = 300; s.x[1] = 200 + gap; s.y[1] = 300; s.dir[1] = 4; s.hp[0] = 10_000; s.hp[1] = 10_000;
  const ai = new ArcadeTactics(AI_NORMAL, ZONER);
  let plants = 0;
  for (let i = 0; i < TICKS; i++) {
    const cmd = ai.apply(createObservationView(w, 0), 0);
    if ((cmd & Cmd.trap) !== 0) plants++;
    step(w, [cmd, i % 2 === 0 ? Cmd.primary : 0]);
  }
  return plants;
}

describe.each(RULES)('ArcadeTactics wires the $name trap rule', ({ owner, spy, live = false, gap }) => {
  it('forced true: the tactics call it with the owner hero and issue a plant command', () => {
    const s = spy();
    s.mockReturnValue(true);
    const plants = duel(owner, gap);
    expect(s.mock.calls.length).toBeGreaterThan(0);
    expect(s.mock.calls.every((c) => (c as unknown[])[0] === owner)).toBe(true);
    expect(plants).toBeGreaterThan(0);
  });

  it('default rule: called with the owner hero; a dark rule never answers true, a live one does', () => {
    const s = spy();
    duel(owner, gap);
    expect(s.mock.calls.length).toBeGreaterThan(0);
    expect(s.mock.calls.every((c) => (c as unknown[])[0] === owner)).toBe(true);
    expect(s.mock.results.some((r) => r.value === true)).toBe(live);
  });
});
