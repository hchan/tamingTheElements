import { ALL_ABILITIES, Cmd, getCharacter, type Agent, type CharacterId, type Command } from '../../core';
import { afterPause, isPauseDialogOpen } from '../a11y/pause-dialog';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_PICK, parsePick, type ArcadePick } from './arcade-pick';
import { arcadeLaunch, type ArcadeLaunchOptions, type ArcadeResult } from './arcade-setup';
import { TrainingDummy, type DummyMode } from './training-dummy';

/** Training starts against a dummy that stands still (mode `stand`) unless the caller picks another. */
export const DEFAULT_DUMMY_MODE: DummyMode = 'stand';

export interface TrainingLaunchOptions extends Pick<ArcadeLaunchOptions, 'onView' | 'onRestart'> {
  readonly onResult: (r: ArcadeResult) => void;
  readonly mode?: DummyMode;
  /** The recorded clip the dummy loads (used by its `playback` mode). */
  readonly clip?: readonly Command[];
  /** Makes the dummy replay this agent instead of following `mode`. */
  readonly ghost?: Agent;
  /** Hands the caller the dummy so a menu can switch its mode while the match runs. */
  readonly onDummy?: (d: TrainingDummy) => void;
  /** Called once per match with the Arena scene, the render view and the frame alpha (view-only mounts, e.g. the hitbox overlay). */
  /** Read every tick: true keeps team 0's hyper meter full (the panel's Infinite meter). */
  readonly infiniteMeter?: () => boolean;
  readonly onScene?: NonNullable<ArenaLaunch['arcadeView']>;
  /** Called on every tick of the live fight with the player's and the dummy's commands. */
  readonly onCommands?: ArenaLaunch['onCommands'];
  /** Sets the sim flag xTrainingHitStun: a plain hit always stuns the dummy (combo drills). Default off. */
  readonly forceHitStun?: boolean;
}

/** The Counter dummy's attack button: its first ability that is not a self-buff (a buff would never hit back). */
function counterCommand(hero: CharacterId): Command {
  const second = getCharacter(hero).abilities[1];
  const first = ALL_ABILITIES.find((d) => d.id === getCharacter(hero).abilities[0]);
  return first?.kind === 'buff' && second !== undefined ? Cmd.secondary : Cmd.primary;
}

/** The Versus launch with the foe swapped for a TrainingDummy; nothing is recorded and no store is reachable. */
export function trainingLaunch(pick: ArcadePick, seed: number, o: TrainingLaunchOptions): ArenaLaunch {
  const picked = parsePick({ ...DEFAULT_PICK, ...pick, level: 'easy' });
  // No "Give up" in the pause menu: there is nothing to lose, Restart and Quit cover it.
  const base: { -readonly [K in keyof ArenaLaunch]: ArenaLaunch[K] } = arcadeLaunch(picked, seed, {
    ...o,
    record: false,
    replays: { add: () => Promise.resolve() },
  });
  delete base.onConcede;
  const dummy = new TrainingDummy(o.mode ?? DEFAULT_DUMMY_MODE, counterCommand(picked.enemy));
  if (o.clip) dummy.loadClip(o.clip);
  if (o.ghost) dummy.setGhost(o.ghost);
  o.onDummy?.(dummy);
  const arcadeView: ArenaLaunch['arcadeView'] = (arena, v, alpha) => {
    base.arcadeView?.(arena, v, alpha);
    o.onScene?.(arena, v, alpha);
  };
  const tickCheats = o.infiniteMeter ? () => ({ godMode: false, instantSwap: false, arcadeMeter: o.infiniteMeter?.() === true }) : undefined;
  const setup = o.forceHitStun === true ? { ...base.setup, flags: { ...base.setup.flags, xTrainingHitStun: true } } : base.setup;
  return { ...base, setup, arcadeView, enemy: dummy, ...(tickCheats ? { tickCheats } : {}), ...(o.onCommands ? { onCommands: o.onCommands } : {}) };
}

export interface TrainingSession {
  /** Starts the first match. */
  start(): void;
  /** The panel's dummy-mode choice: applied to the live dummy now and kept for every restart. */
  setMode(mode: DummyMode): void;
  /** The recorded dummy clip: loaded into the live dummy now and kept for every restart. */
  setClip(clip: readonly Command[]): void;
  /** Replays this agent through the dummy (undefined returns to the chosen mode); kept for every restart. Restarts the match so the replay begins at tick 0. */
  setGhost(make: (() => Agent) | undefined): void;
  /** The panel's Infinite meter: refilled every tick of the live match and kept for every restart. */
  setInfiniteMeter(on: boolean): void;
  /** A drill's forced hit-stun (sim flag xTrainingHitStun): a flag is fixed at match start, so a change restarts the match; no change does nothing. */
  setForceHitStun(on: boolean): void;
  /** The page is going: a match still waiting for Resume is not started. */
  dispose(): void;
  /** The panel's Reset: a fresh match, same seed and pick. A finished match restarts the same way (no results screen here). */
  reset(): void;
}

/** Keeps the dummy and chosen mode between matches; `run` mounts each launch (the page destroys the previous one first). */
export function trainingSession(
  run: (l: ArenaLaunch) => void,
  seed: number,
  pick: ArcadePick = DEFAULT_PICK,
  onScene?: TrainingLaunchOptions['onScene'],
  onCommands?: TrainingLaunchOptions['onCommands'],
): TrainingSession {
  let dummy: TrainingDummy | undefined;
  let mode = DEFAULT_DUMMY_MODE;
  let clip: readonly Command[] = [];
  let ghost: (() => Agent) | undefined;
  let infinite = false;
  let hitStun = false;
  /** What the running match was started with; a panel choice back to it needs no new one. */
  let running = { hitStun, ghost };
  let drop = (): void => undefined;
  /** "Reset position" waiting for Resume: no later choice may call that fresh match off. */
  let resetWaiting = false;
  const launch = (): void => {
    drop();
    resetWaiting = false;
    running = { hitStun, ghost };
    run(trainingLaunch(pick, seed, { mode, clip, ...(ghost ? { ghost: ghost() } : {}), onDummy: (d) => { dummy = d; }, infiniteMeter: () => infinite, ...(hitStun ? { forceHitStun: true } : {}), ...(onScene ? { onScene } : {}), ...(onCommands ? { onCommands } : {}), onResult: launch, onRestart: launch }));
  };
  /** A panel choice that needs a fresh match: with the fight held by the pause menu, it starts at Resume. */
  const relaunch = (): void => {
    drop();
    drop = afterPause(launch);
  };
  const changed = (): void => {
    if (isPauseDialogOpen() && !resetWaiting && hitStun === running.hitStun && ghost === running.ghost) drop();
    else relaunch();
  };
  return {
    start: launch,
    dispose: () => { drop(); },
    setMode: (m) => {
      // The panel sends the mode on every change: only a new one may wipe what the dummy remembers.
      if (m === mode) return;
      mode = m;
      dummy?.setMode(m);
    },
    setInfiniteMeter: (on) => {
      infinite = on;
    },
    setForceHitStun: (on) => {
      if (on === hitStun) return;
      hitStun = on;
      changed();
    },
    setClip: (c) => {
      clip = c;
      dummy?.loadClip(c);
    },
    setGhost: (make) => {
      ghost = make;
      changed();
    },
    reset: () => {
      resetWaiting = true;
      relaunch();
    },
  };
}
