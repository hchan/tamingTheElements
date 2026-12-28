import type { Command } from './commands';
import type { EventSink, SimEvent } from './events';
import { EventSink as Sink } from './events';
import { deathSystem } from './systems/death';
import { ccSystem } from './systems/arcade/cc';
import { overTimeSystem } from './systems/arcade/over-time';
import { woundSystem } from './systems/arcade/wound';
import { debuffSystem } from './systems/debuffs';
import { movementSystem } from './systems/movement';
import { statusSystem } from './systems/status';
import { restSystem } from './systems/rest';
import { abilitiesSystem } from './systems/abilities';
import { swapSystem } from './systems/swap';
import { meleeSystem } from './systems/melee';
import { captureSystem } from './systems/capture';
import { projectileSystem } from './systems/projectile';
import { endSystem } from './systems/end';
import { arcadeInputSystem } from './systems/arcade/input';
import { chargeSystem } from './systems/arcade/charge';
import { arcadeClashSystem } from './systems/arcade/clash';
import { arcadeSuperSystem } from './systems/arcade/super';
import { arcadeRoundSystem } from './systems/arcade/round';
import { arcadeTrapSystem } from './systems/arcade/trap';
import { assistStep } from './systems/arcade/assist';
import { World as W } from './state';
import { advanceGameClock, clockHeld } from './clock';
import type { SimWorld } from './world';

type System = (world: SimWorld, cmds: readonly [Command, Command], sink: EventSink) => void;

/**
 * The `swap` slot: tags, then assist calls (arcade/assist.ts, flag yAssist only), which read the tags of this tick (a same-tick
 * tag wins). Wired here because arcade/assist.ts imports swap.ts.
 */
function swapSlot(world: SimWorld, cmds: readonly [Command, Command], sink: EventSink): void {
  assistStep(world, sink, swapSystem(world, cmds, sink));
}

/** Leading SYSTEMS entries that run even while an Arcade freeze or KO slow motion holds the game clock: just `input`. */
export const UNFROZEN_SYSTEMS = 1;

/**
 * Fixed system order; the Arcade systems fill the `input`, `traps`, `collision`, `health` and `cleanup` slots and return
 * at once in Classic.
 */
export const SYSTEMS: readonly (readonly [string, System])[] = [
  ['input', arcadeInputSystem],
  ['swap', swapSlot],
  ['movement', movementSystem],
  ['traps', arcadeTrapSystem],
  ['abilities', abilitiesSystem],
  ['melee', meleeSystem],
  ['projectiles', projectileSystem],
  ['capture', captureSystem],
  ['collision', arcadeClashSystem],
  ['charge', chargeSystem],
  ['health', arcadeSuperSystem],
  // Before death: a lethal wound knocks out on its own tick, so no heal (rest, drip, swing) can undo it on the next.
  ['wound', woundSystem],
  ['death', deathSystem],
  ['debuffs', debuffSystem],
  ['cc', ccSystem],
  ['overTime', overTimeSystem],
  ['status', statusSystem],
  ['rest', restSystem],
  ['cleanup', arcadeRoundSystem],
  ['end', endSystem],
];

/**
 * Advances the world one 50 Hz tick and returns the events it produced. The first UNFROZEN_SYSTEMS slots (`input`) run
 * every tick; while an Arcade freeze or a KO slow-motion hold stops the game clock (`clockHeld`, never true in Classic)
 * every other system is skipped and the game clock stays put. `W.tick` always advances.
 */
export function step(world: SimWorld, cmds: readonly [Command, Command]): readonly SimEvent[] {
  const s = world.state;
  const w = s.world;
  const sink = new Sink(w[W.tick] ?? 0);
  let frozen = false;
  for (const [i, [, system]] of SYSTEMS.entries()) {
    if (i === UNFROZEN_SYSTEMS) frozen = clockHeld(s);
    if (frozen) break;
    system(world, cmds, sink);
  }
  w[W.tick] = (w[W.tick] ?? 0) + 1;
  if (!frozen) advanceGameClock(s);
  return sink.events;
}
