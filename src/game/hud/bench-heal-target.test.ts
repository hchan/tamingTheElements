import { Cmd, EntityFlag, RoundPhase, collectCommands, createMatch, createRenderView, step, type Agent, type CharacterId } from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Math: { Vector2: class { constructor(readonly x = 0, readonly y = 0) {} } } } }));

import { DEFAULT_PICK } from '@game/app/arcade-pick';
import { arcadeSetup } from '@game/app/arcade-setup';
import { collectSide } from './bars';
import type { HudBarPainter } from './hud-bar-painter';
import type { HudFlags } from './hud-ctx';
import { HudPortraits } from './hud-portraits';
import { chipRect } from './slim-hud';

/** A real 3 a side match in its fight, with player 1 driven by `bits` and player 2 idle. */
function match() {
  const world = createMatch(arcadeSetup({ ...DEFAULT_PICK, partner: 'pax' as CharacterId, partner2: 'treenoc' as CharacterId }, 1, false));
  const view = createRenderView(world);
  let bits = 0;
  const agents = [{ observe: () => bits }, { observe: () => 0 }] as unknown as [Agent, Agent];
  const tick = (b = 0): void => { bits = b; step(world, collectCommands(world, agents)); };
  for (let i = 0; i < 1000 && view.arcade()?.phase !== RoundPhase.fight; i++) tick();
  for (let i = 0; i < 5; i++) tick();
  return { world, view, tick };
}

/** Which of side 0's bench heroes wear the heal plus, by drawing every chip as the HUD does. */
function plusOn(view: ReturnType<typeof match>['view']): number[] {
  const bars = { drawBar: () => undefined, drawTrail: () => undefined } as unknown as HudBarPainter;
  const portraits = new HudPortraits({ time: { now: 0 } } as never, { highContrast: false, reduceMotion: true } as HudFlags, bars, () => undefined);
  return collectSide(view, 0).bench.flatMap((c, i) => {
    const r = chipRect(0, i);
    const hits: number[] = [];
    const gfx: object = new Proxy({}, {
      get: (_t, name) => (...a: number[]) => {
        if (name === 'fillCircle' && a[0] === r.x + r.size - 8 && a[1] === r.y + 8) hits.push(c.id);
        return gfx;
      },
    });
    portraits.drawChip(gfx as never, view, 0, i, c);
    return hits;
  });
}

function benchIds(view: ReturnType<typeof match>['view']): [number, number] {
  return collectSide(view, 0).bench.map((c) => c.id) as [number, number];
}

describe('the bench heal plus in 3 a side', () => {
  it('is worn only by the hero the heal goes to', () => {
    const { world, view, tick } = match();
    const s = world.state;
    const [first, second] = benchIds(view);
    for (const id of [first, second]) s.hp[id] = (s.maxHp[id] ?? 0) >> 2;
    expect(plusOn(view)).toEqual([first]);
    // The sim agrees: the chord raises that hero far more than the other one.
    const before = [s.hp[first] ?? 0, s.hp[second] ?? 0];
    tick(Cmd.down);
    for (let i = 0; i < 3; i++) tick(Cmd.down | Cmd.elemental);
    const gain = [(s.hp[first] ?? 0) - (before[0] ?? 0), (s.hp[second] ?? 0) - (before[1] ?? 0)];
    expect(gain[0]).toBeGreaterThan(gain[1] ?? 0);
  });

  it('moves to the other hero when the first is knocked out on the bench', () => {
    const { world, view } = match();
    const [first, second] = benchIds(view);
    const s = world.state;
    s.hp[second] = (s.maxHp[second] ?? 0) >> 2;
    s.hp[first] = 0;
    s.flags[first] = (s.flags[first] ?? 0) | EntityFlag.dead;
    expect(plusOn(view)).toEqual([second]);
  });
});
