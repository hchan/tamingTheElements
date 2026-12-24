import { describe, expect, it } from 'vitest';
import { METER_MAX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_TEAM_BASE, ArcadeT } from '../../state';
import { step } from '../../step';
import { skipIntro } from './round-testkit';

// Pins the e2e journey delayed-hyper-shot.spec.ts at sim level: a 3v3 team with a full bar presses Super, then presses it again after
// the freeze, twice; each fresh press chains the next teammate in at the caster's spot (A to B to C), each with its own super.
const AFTER_FREEZE = 30;

describe('3v3 delayed hyper team chain (stepped match)', () => {
  it('two fresh Super presses chain A to B to C at the caster spot and spend the bar', () => {
    const w = skipIntro(createMatch({
      simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: ['sindarosa', 'pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
      p2: [{ character: characterId('fiara'), xp: 1 }],
    }));
    const s = w.state;
    s.x[0] = 300;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_MAX;
    s.x[3] = 1500;
    const started: SimEvent[] = [];
    const press = (): void => {
      for (const cmd of [Cmd.super, 0, 0, 0, 0]) started.push(...step(w, [cmd, 0]).filter((e) => e.kind === SimEventKind.superStarted));
    };
    const idle = (n: number): void => { for (let i = 0; i < n; i++) step(w, [0, 0]); };

    press();
    expect(started).toHaveLength(1);
    expect(started[0]?.['chained']).toBeUndefined();
    idle(AFTER_FREEZE);
    press();
    expect(started).toHaveLength(2);
    expect(started[1]?.['chained']).toBe(1);
    const second = started[1]?.['caster'] ?? -1;
    expect(second, 'the partner swapped in').not.toBe(started[0]?.['caster']);
    expect(Math.abs((s.x[second] ?? 0) - 300), 'at the caster spot').toBeLessThan(80);
    idle(AFTER_FREEZE);
    press();
    expect(started).toHaveLength(3);
    expect(started[2]?.['chained']).toBe(1);
    const heroes = started.map((e) => e['caster']);
    expect(new Set(heroes).size, 'three distinct heroes in the chain').toBe(3);
    expect(new Set(started.map((e) => e['superId'])).size, 'each link has its own super').toBe(3);
    // Three bars spent from a full 3000 (hits may have refilled a little): under one bar is left.
    expect(s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] ?? 0).toBeLessThan(1000);
  });
});
