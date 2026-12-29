import type { ComboReadout } from './training-combo';
import type { DummyMode } from './training-dummy';
import { plural } from '../platform/text';

/**
 * Combo trainer drills (view side). A drill pins the practice foe to one reaction and sets a hit goal; guard reactions are dummy
 * modes (the dummy is an Agent, training-dummy.ts), and `forceHitStun` sets the sim flag xTrainingHitStun (default off elsewhere).
 */
export interface Drill {
  readonly id: string;
  readonly label: string;
  /** Dummy mode the drill forces while it is active. */
  readonly dummy: DummyMode;
  /** Hits one combo must reach to clear the drill. */
  readonly goalHits: number;
  /** True when the drill sets the sim's forced hit-stun on the dummy (flag xTrainingHitStun), so it cannot slip out of the combo. */
  readonly forceHitStun?: boolean;
  /** True when only combos begun after the dummy has attacked count. */
  readonly needsCounter?: boolean;
}

export const DRILLS: readonly Drill[] = [
  { id: 'standing3', label: 'Standing 3-hit', dummy: 'stand', goalHits: 3 },
  { id: 'standing5', label: 'Standing 5-hit', dummy: 'stand', goalHits: 5, forceHitStun: true },
  { id: 'guardBreak', label: 'Break the guard', dummy: 'guard', goalHits: 2 },
  { id: 'counterPunish', label: 'Punish the counter', dummy: 'counter', goalHits: 3, needsCounter: true },
];

export interface DrillProgress {
  readonly drill: Drill | undefined;
  /** Best combo (hits) landed since the drill was selected. */
  readonly best: number;
  /** Times a combo reached the goal. */
  readonly clears: number;
}

/** Tracks one drill at a time against combo readouts; pure, so tests need no match. */
export class DrillTracker {
  private drill: Drill | undefined;
  private best = 0;
  private clears = 0;

  private opening = false;
  private punishing = false;

  /** A fresh match (Reset, Restart): the dummy has not attacked in it. Best and clears stay. */
  restarted(): void {
    this.opening = false;
    this.punishing = false;
  }

  /** The dummy attacked: the next combo is a punish. */
  countered(): void {
    this.opening = true;
  }

  /** A new combo began; it takes the opening, if there is one. */
  comboStarted(): void {
    this.punishing = this.opening;
    this.opening = false;
  }

  /** `undefined` ends the drill; selecting a drill resets its progress. */
  select(drill: Drill | undefined): void {
    this.drill = drill;
    this.best = 0;
    this.clears = 0;
    this.opening = false;
    this.punishing = false;
  }

  /** Feed a combo readout; `prevHits` is the same combo's hits at the previous report, so a clear counts once per combo. */
  record(c: ComboReadout | undefined, prevHits = 0): DrillProgress {
    if (this.drill && c && (!this.drill.needsCounter || this.punishing)) {
      this.best = Math.max(this.best, c.hits);
      if (prevHits < this.drill.goalHits && c.hits >= this.drill.goalHits) this.clears++;
    }
    return this.progress();
  }

  progress(): DrillProgress {
    return { drill: this.drill, best: this.best, clears: this.clears };
  }
}

/** Next drill in the cycle: off, then each drill, then off again. */
export function cycleDrill(current: Drill | undefined): Drill | undefined {
  if (!current) return DRILLS[0];
  const i = DRILLS.findIndex((d) => d.id === current.id);
  return DRILLS[i + 1];
}

export function drillText(p: DrillProgress): string {
  if (!p.drill) return 'Drill: off';
  return `${p.drill.label}: best ${plural(p.best, 'hit')} of ${String(p.drill.goalHits)}, cleared ${String(p.clears)}x`;
}
