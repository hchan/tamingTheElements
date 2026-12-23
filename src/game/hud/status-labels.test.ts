import { describe, expect, it } from 'vitest';
import { StatusId, type RenderStatus, type RenderView } from '@core/index';
import { isHostile } from './buffs';
import { collectStatusChips } from './status-icons';

/** Ids that are deliberately never a chip (none, and the two hidden CC bookkeeping statuses; see the StatusId comment in core). */
const HIDDEN: readonly number[] = [StatusId.none, StatusId.ccWard, StatusId.kindled, StatusId.gnarlMark];
const viewWith = (statusId: number): RenderView =>
  ({
    tick: 0,
    forEachStatus: (_id: number, visit: (s: RenderStatus) => void) => {
      visit({ id: statusId, startTick: 0, expireTick: 100 });
    },
    actionBar: () => ({ tick: 0, elemental: undefined }),
    arcade: () => undefined,
  }) as unknown as RenderView;

const chipFor = (statusId: number) => collectStatusChips(viewWith(statusId), 0, 1, 'fire', 0).find((c) => c.key === `s${String(statusId)}`);

const shown: number[] = Object.values(StatusId).filter((id) => !HIDDEN.includes(id));

describe('every shown StatusId has a chip label and classification', () => {
  for (const id of shown) {
    it(`status ${String(id)} has a label and hostile flag matching isHostile`, () => {
      const chip = chipFor(id);
      expect(chip).toMatchObject({ key: `s${String(id)}` });
      expect(chip?.label.trim().length).toBeGreaterThan(0);
      expect(chip?.hostile).toBe(isHostile(id));
      expect(chip?.glyph).toBe(isHostile(id) ? 'cross' : 'plus');
    });
  }
});

describe('new chip labels', () => {
  it('thorns is a friendly THORNS chip and wound a hostile WOUND chip', () => {
    expect(chipFor(StatusId.thorns)).toMatchObject({ label: 'THORNS', hostile: false });
    expect(chipFor(StatusId.wound)).toMatchObject({ label: 'WOUND', hostile: true });
  });
});
