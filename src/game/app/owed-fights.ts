import type { SaveV2 } from '@core/menu-index';

// Leaf module: finished fights the store would not take, kept until a later write takes them or their save is gone.

export interface OwedFight {
  /** The slot it belongs to: the tester's throwaway one, or the real save. */
  readonly throwaway: boolean;
  /** False for another game (a new or imported save): the fight is never added to one. */
  readonly fits: (latest: SaveV2) => boolean;
  readonly add: (latest: SaveV2) => SaveV2;
}

export type WriteOutcome = 'saved' | 'otherGame' | 'failed';

/** `latest` with every fight of `batch` that belongs to it, oldest first. */
export const addOwed = (batch: readonly OwedFight[], latest: SaveV2): SaveV2 =>
  batch.reduce((save, fight) => (fight.fits(save) ? fight.add(save) : save), latest);

export class OwedFights {
  /** Oldest first, each with the write that has it in hand, if one has. */
  private readonly fights = new Map<OwedFight, Promise<WriteOutcome> | undefined>();

  add(fight: OwedFight): void {
    this.fights.set(fight, undefined);
  }

  /** Whether the slot is owed anything, in hand or not. */
  has(throwaway: boolean): boolean {
    return [...this.fights.keys()].some((f) => f.throwaway === throwaway);
  }

  /** The slot's fights a new write may take: one already in hand would be saved twice. */
  waiting(throwaway: boolean): OwedFight[] {
    return [...this.fights].filter(([f, write]) => f.throwaway === throwaway && !write).map(([f]) => f);
  }

  /** The write now in hand for some of the slot's fights. It may never answer, so nothing may wait on it to go on. */
  writing(throwaway: boolean): Promise<WriteOutcome> | undefined {
    return [...this.fights].find(([f, write]) => f.throwaway === throwaway && write !== undefined)?.[1];
  }

  /** `write` has `batch` in hand until it answers. A failed write leaves them owed; any other answer takes them off. */
  carry(batch: readonly OwedFight[], write: Promise<WriteOutcome>): Promise<WriteOutcome> {
    for (const fight of batch) this.fights.set(fight, write);
    return write.then((outcome) => {
      for (const fight of batch) {
        if (!this.fights.has(fight)) continue; // dropped meanwhile
        if (outcome === 'failed') this.fights.set(fight, undefined);
        else this.fights.delete(fight);
      }
      return outcome;
    });
  }

  /** The slot's save was replaced by a new game. */
  drop(throwaway: boolean): void {
    for (const fight of [...this.fights.keys()]) if (fight.throwaway === throwaway) this.fights.delete(fight);
  }
}
