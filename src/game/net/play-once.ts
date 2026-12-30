import { ROLLBACK_WINDOW, SimEventKind, type SimEvent } from '@core/index';

/** `HitStopCause.super` and `.ko`: the freezes that start the super cut-in and the K.O. wash and camera punch. */
const SUPER_STOP = 2;
const KO_STOP = 3;

/** True when the event leaves something on screen for longer than a rollback takes to withdraw it, so the views must undo it. */
export function leavesTrace(e: SimEvent): boolean {
  const k = e.kind;
  if (k === SimEventKind.ko || k === SimEventKind.died || k === SimEventKind.superStarted) return true;
  if (k === SimEventKind.weatherChanged || k === SimEventKind.cleanse) return true;
  return k === SimEventKind.hitStop && (e['cause'] === SUPER_STOP || e['cause'] === KO_STOP);
}

/** One-off effects and calls: a second showing on another tick reads as a second hit, tag or super. */
const ONE_OFF: ReadonlySet<number> = new Set(
  (['damage', 'hitConfirmed', 'hitStop', 'blocked', 'guarded', 'parried', 'guardBroken', 'dashed', 'perfectDodge', 'clash', 'superStarted', 'tagIn', 'ko', 'died', 'weatherChanged', 'cleanse', 'trapTriggered', 'gemTaken', 'runStarted', 'snag', 'hazardWarn', 'hazardStrike', 'trapPlaced', 'trapArmed'] as const).map((n) => SimEventKind[n]),
);
/** The fields that say who and what; amounts and positions may differ when the same thing happens a few ticks away. */
const SUBJECT = ['attacker', 'target', 'caster', 'team', 'id', 'ability', 'cause', 'element', 'weather', 'trap', 'perfect', 'broke', 'reason'] as const;

interface Seen {
  /** `group:seq` ids the session currently holds for the tick. */
  readonly ids: Set<string>;
  /** Per `group` (source, kind and subject): how many of those ids there are, and how many events were passed on. */
  readonly groups: Map<string, { held: number; shown: number }>;
}

/** A round or match result: a correction can give it to the other side, and that one must pass. */
const isResult = (e: SimEvent): boolean => e.kind === SimEventKind.roundEnded || e.kind === SimEventKind.matchEnded;
/** One source, kind and subject. The subject counts: one source holds both sides of a trade, and one hit is not the other's. */
const group = (e: SimEvent): string =>
  `${String(e.sourceId)}:${String(e.kind)}:${SUBJECT.map((f) => String(e[f])).join()}${isResult(e) ? `:${String(e['winner'])}` : ''}`;
const id = (e: SimEvent): string => `${group(e)}:${String(e.seq)}`;

/**
 * Under rollback the session re-emits an event whose payload changed (a correction) under the same stable id, and one whose
 * `seq` moved (a corrected input added an earlier event in the tick) under a new id while retracting the old one. Sounds and
 * effects must not play twice, so a tick passes on only as many events of one source, kind and subject as it has not yet shown, and a
 * one-off that was taken back and comes back within a rollback window of its tick counts as the one already shown. A
 * retracted short effect or sound cannot be un-played; one that leaves a trace (`leavesTrace`) and does not come back in the
 * same update is told to `withdrawn`, to be undone, and plays again if it returns. Ticks older than `keep` are forgotten
 * (corrections arrive within the rollback window).
 */
export class PlayOnce {
  private readonly seen = new Map<number, Seen>();
  /** Shown one-offs a rollback took back that may still come back on another tick. */
  private owed: SimEvent[] = [];
  constructor(
    private readonly keep = 16,
    private readonly withdrawn: (gone: readonly SimEvent[]) => void = () => undefined,
    /** Everything the session withdrew, shown or not: for views that compare the state with what they saw last. */
    private readonly retractions: (gone: readonly SimEvent[]) => void = () => undefined,
  ) {}

  /** The events not shown before; the input array itself when nothing was a repeat. `retracted`: the ids the session withdrew. */
  fresh(events: readonly SimEvent[], retracted: readonly SimEvent[] = []): readonly SimEvent[] {
    if (retracted.length > 0) this.retractions(retracted);
    const dropped: SimEvent[] = [];
    for (const e of retracted) {
      const at = this.seen.get(e.tick);
      if (at?.ids.delete(id(e))) {
        const g = at.groups.get(group(e));
        if (g) g.held--;
        dropped.push(e);
      }
    }
    const unseen = events.filter((e) => this.show(e));
    const gone = this.takeBack(dropped);
    this.owed.push(...gone.filter((e) => ONE_OFF.has(e.kind)));
    const passed = unseen.filter((e) => !this.cameBack(e));
    const out = passed.map((e) => this.restated(e));
    this.tellLost(gone);
    if (events.length > 0) this.forget((events[events.length - 1] as SimEvent).tick);
    return out.length === events.length && out.every((e, i) => e === events[i]) ? events : out;
  }

  /** A run start a rollback turned into a break (or back) is still one start: passed on for its call-out, marked `heard` so it sounds once. */
  private restated(e: SimEvent): SimEvent {
    if (e.kind !== SimEventKind.runStarted) return e;
    const at = this.owed.findIndex((o) => o.kind === e.kind && o.sourceId === e.sourceId && Math.abs(o.tick - e.tick) <= ROLLBACK_WINDOW);
    if (at >= 0) this.owed.splice(at, 1);
    else if (!this.seen.get(e.tick)?.groups.get(group({ ...e, broke: e['broke'] === 1 ? 0 : 1 }))?.shown) return e;
    return { ...e, heard: 1 };
  }

  /** Of the dropped events, those no new one of the same tick stands in for (a renumbered event is still there): they count as not shown. */
  private takeBack(dropped: readonly SimEvent[]): SimEvent[] {
    return dropped.filter((e) => {
      const g = this.seen.get(e.tick)?.groups.get(group(e));
      if (g === undefined || g.shown <= g.held) return false;
      g.shown--;
      return true;
    });
  }

  /** True when `e` is a taken-back one-off on another tick; it is used up. */
  private cameBack(e: SimEvent): boolean {
    const at = this.owed.findIndex((o) => Math.abs(o.tick - e.tick) <= ROLLBACK_WINDOW && group(o) === group(e));
    if (at < 0) return false;
    this.owed.splice(at, 1);
    return true;
  }

  /** Reports what left a trace and did not come back; it is no longer owed, so a later return plays again. */
  private tellLost(gone: readonly SimEvent[]): void {
    const lost = gone.filter((e) => leavesTrace(e) && this.owed.includes(e));
    if (lost.length === 0) return;
    this.owed = this.owed.filter((e) => !lost.includes(e));
    this.withdrawn(lost);
  }

  private forget(newest: number): void {
    for (const t of this.seen.keys()) if (t < newest - this.keep) this.seen.delete(t);
    if (this.owed.length > 0) this.owed = this.owed.filter((e) => e.tick >= newest - this.keep);
  }

  private show(e: SimEvent): boolean {
    let at = this.seen.get(e.tick);
    if (at === undefined) {
      at = { ids: new Set(), groups: new Map() };
      this.seen.set(e.tick, at);
    }
    if (at.ids.has(id(e))) return false;
    at.ids.add(id(e));
    let g = at.groups.get(group(e));
    if (g === undefined) {
      g = { held: 0, shown: 0 };
      at.groups.set(group(e), g);
    }
    g.held++;
    if (g.held <= g.shown) return false;
    g.shown++;
    return true;
  }
}
