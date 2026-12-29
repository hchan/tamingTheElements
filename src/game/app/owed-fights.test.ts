import { describe, expect, it } from 'vitest';
import { OwedFights, type OwedFight, type WriteOutcome } from './owed-fights';

const fight: OwedFight = { throwaway: false, fits: () => true, add: (save) => save };

describe('owed fights', () => {
  it('keeps a fight dropped during a slow write dropped when that write fails', async () => {
    const owed = new OwedFights();
    owed.add(fight);
    let end: (outcome: WriteOutcome) => void = () => undefined;
    const written = owed.carry(owed.waiting(false), new Promise<WriteOutcome>((resolve) => (end = resolve)));
    owed.drop(false); // New game while the save is still in hand.
    end('failed');
    await written;
    expect(owed.has(false)).toBe(false);
  });
});
