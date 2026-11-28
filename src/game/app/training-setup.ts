import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_PICK, parsePick, type ArcadePick } from './arcade-pick';
import { arcadeLaunch, type ArcadeLaunchOptions, type ArcadeResult } from './arcade-setup';
import { TrainingDummy, type DummyMode } from './training-dummy';

/** Training starts against a dummy that stands still (mode `stand`) unless the caller picks another. */
export const DEFAULT_DUMMY_MODE: DummyMode = 'stand';

export interface TrainingLaunchOptions extends Pick<ArcadeLaunchOptions, 'onView' | 'onRestart'> {
  readonly onResult: (r: ArcadeResult) => void;
  readonly mode?: DummyMode;
  /** Hands the caller the dummy so a menu can switch its mode while the match runs. */
  readonly onDummy?: (d: TrainingDummy) => void;
}

/** The Versus launch with the foe swapped for a TrainingDummy; nothing is recorded and no store is reachable. */
export function trainingLaunch(pick: ArcadePick, seed: number, o: TrainingLaunchOptions): ArenaLaunch {
  const base = arcadeLaunch(parsePick({ ...DEFAULT_PICK, ...pick, level: 'easy' }), seed, {
    ...o,
    record: false,
    replays: { add: () => Promise.resolve() },
  });
  const dummy = new TrainingDummy(o.mode ?? DEFAULT_DUMMY_MODE);
  o.onDummy?.(dummy);
  return { ...base, enemy: dummy };
}
