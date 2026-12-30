import { requestOpenTesterPanel } from '@ui/tester/install';
import { getPrefs } from '../platform/a11y/prefs';
import { playSfx } from '../audio/sfx';
import { retirePracticePointer } from '../platform/practice-pointer';
import { tester } from '../platform/tester/session';
import type { ArenaLaunch } from '../scenes/launch';
import type { ArcadePick } from './arcade-pick';
import type { arcadeLaunch as ArcadeLaunchFn, ArcadeResult } from './arcade-setup';
import { openingRush } from './tour-match';
import { mountWindupCue } from './tour-windup';
import { watchTouch, type touchButtons } from './touch-controls';

/** What `launchArena` needs for one fight: the pick and seed, whether the enemy opens with a rush, and the result hook. */
interface ArenaOptions {
  readonly arcadeLaunch: typeof ArcadeLaunchFn;
  readonly pick: ArcadePick;
  readonly seed: number;
  /** True on the first stage: the enemy opens with a wind-up rush. */
  readonly rush: boolean;
  readonly cc: boolean;
  readonly buttons: ReturnType<typeof touchButtons>;
  /** What quitting this fight costs, for the pause menu. */
  readonly quitNote?: string;
  readonly onResult: (res: ArcadeResult) => void;
  /** The knockout: `onResult` follows after the result beat, unless the player leaves in it. Not called on Give up. */
  readonly onDecided?: (outcome: ArcadeResult['outcome']) => void;
}

/** The arena launch for a tour fight: Arcade setup, an opening rush when asked, tester hooks; never records. */
export function launchArena({ arcadeLaunch, pick, seed, rush: wantRush, cc, buttons, quitNote, onResult, onDecided }: ArenaOptions): ArenaLaunch {
  const base: ArenaLaunch = arcadeLaunch(pick, seed, {
    onView: (v) => { watchTouch(buttons, v); },
    cheats: tester.enabled,
    cc,
    record: false,
    // Never recording, so the store is never written: the Tour keeps only its own run.
    replays: { add: () => Promise.reject(new Error('The Tour does not record replays')) },
    // A won fight ends the main menu's pointer for new players.
    onResult: (res) => {
      if (res.outcome === 'win') retirePracticePointer();
      onResult(res);
    },
  });
  const faded: ArenaLaunch = {
    ...base,
    stageFade: true,
    ...(quitNote === undefined ? {} : { quitNote }),
    onDecided: ({ winner }) => {
      if (winner === 0) retirePracticePointer();
      onDecided?.(winner === 0 ? 'win' : winner === 1 ? 'lose' : 'draw');
    },
  };
  const rush = wantRush && base.enemy ? openingRush(base.enemy) : undefined;
  const rushed: ArenaLaunch = rush
    ? {
        ...faded,
        enemy: rush,
        arcadeView: (arena, v, alpha) => {
          base.arcadeView?.(arena, v, alpha);
          mountWindupCue(arena, v, alpha, rush.windupLeft, () => getPrefs().reduceMotion, () => { playSfx('cast', 'fire'); });
        },
      }
    : faded;
  return tester.enabled ? { ...rushed, tester: { session: tester, openPanel: requestOpenTesterPanel } } : rushed;
}
