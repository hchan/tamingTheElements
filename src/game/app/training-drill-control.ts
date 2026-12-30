import { cycleDrill, type Drill, type DrillTracker } from './training-drills';
import type { TrainingPanelState } from './training-panel-model';
import type { trainingPanel } from './training-panel-view';
import type { TrainingSession } from './training-setup';

export interface DrillControl {
  /** The panel's Next drill button. */
  cycle(): void;
  /** Every panel change: one made by hand against the drill ends it. */
  changed(s: TrainingPanelState): void;
  /** The page is going: the options to keep when a drill still holds the Dummy, else undefined. */
  leaving(): TrainingPanelState | undefined;
}

/** A drill only borrows the Dummy and the ghost: what the player had chosen comes back when the drills go off. */
export function drillControl(drills: DrillTracker, panel: () => ReturnType<typeof trainingPanel>, session: () => TrainingSession | undefined): DrillControl {
  let own: Pick<TrainingPanelState, 'dummyMode' | 'ghost' | 'ghostReplayId'> | undefined;
  const select = (next: Drill | undefined): void => {
    drills.select(next);
    panel().setDrill(drills.progress());
    session()?.setForceHitStun(next?.forceHitStun === true);
  };
  return {
    cycle: () => {
      const current = drills.progress().drill;
      const next = cycleDrill(current);
      const was = own;
      own = next ? (current ? own : panel().state()) : undefined;
      drills.select(undefined); // the dummy is set up first, so the change does not end the new drill
      if (next) {
        panel().dispatch({ type: 'ghostOff' });
        panel().dispatch({ type: 'setDummyMode', mode: next.dummy });
      } else if (was) {
        panel().dispatch({ type: 'setDummyMode', mode: was.dummyMode });
        panel().dispatch({ type: 'restoreGhost', ghost: was.ghost, replayId: was.ghostReplayId });
      }
      select(next);
    },
    changed: (s) => {
      // A drill holds only while the dummy does what it asks for.
      const drill = drills.progress().drill;
      if (!drill || (s.dummyMode === drill.dummy && s.ghost === 'off')) return;
      const was = own;
      own = undefined;
      select(undefined);
      // What was picked by hand wins; a ghost leaves the drill's Dummy under it, which goes back.
      if (was && s.dummyMode === drill.dummy) panel().dispatch({ type: 'setDummyMode', mode: was.dummyMode });
    },
    leaving: () => (own ? { ...panel().state(), dummyMode: own.dummyMode } : undefined),
  };
}
