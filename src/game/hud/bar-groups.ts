import { ARCADE_SLOT_TABLE } from '@core/index';
import { LOGICAL_WIDTH as LOGICAL_W } from '../boot/viewport';
import { BAR_Y, LOGICAL_HEIGHT, MAX_SLOTS, MIRROR_SIDE, slotSide, type ActionSlot, type BarGroup, type GroupHeader, type GroupedBar } from './action-bar';

/**
 * Grouped action bar (ideas/brainstorm/action-bar-rethink-hero-kits.md, docs/design/action-bar-kits.md), the default Arcade bar since S5
 * (the flat row and the `?ff=barGroups` flag are retired). VIEW-ONLY: the same boxes as the old flat bar, in the same cooldown renderer and with the same keys and touch
 * overlays, but re-ordered into labelled groups: HERO (the two signature abilities and the Trap, which becomes hero slot 3), COMMON
 * (Guard, the element's ability, Weather: the same for every hero) and TEAM (Tag, Snag, Charge, Dash, Super). Cleanse joins COMMON when
 * the sim has it. Nothing here touches the sim.
 */
/** Group order = first appearance in the slot table (hero, common, team). */
export const GROUP_ORDER: readonly BarGroup[] = [...new Set(ARCADE_SLOT_TABLE.map((r) => r.group))];
export const GROUP_TITLE: Readonly<Record<BarGroup, string>> = { hero: 'HERO', common: 'COMMON', team: 'TEAM' };
/** Space between groups and the height of the title strip above the boxes (logical px). */
export const GROUP_GAP = 14;
export const HEADER_H = 16;

const GROUP_BY_KIND: ReadonlyMap<string, BarGroup> = new Map(ARCADE_SLOT_TABLE.map((r) => [r.kind, r.group]));

/** Which group a box belongs to (read from ARCADE_SLOT_TABLE; a kind the table lacks falls to TEAM). */
export function groupOf(kind: ActionSlot['kind']): BarGroup {
  return GROUP_BY_KIND.get(kind) ?? 'team';
}

/** Space between Player 2's readout and the headers under it: a ready Super box glows 8 px past its edge. */
const READOUT_GAP = 8;

/**
 * Top of Player 2's mirrored readout (local two-player): its own row above the group headers, sized for a full bar (MAX_SLOTS boxes)
 * so it does not move as boxes come and go.
 */
export function readoutTop(k?: number): number {
  const size = slotSide(k);
  const rows = Math.ceil((1 + MAX_SLOTS * size + (GROUP_ORDER.length - 1) * GROUP_GAP) / LOGICAL_W);
  const y0 = Math.min(BAR_Y + 1, LOGICAL_HEIGHT - size - 1);
  return y0 - (rows - 1) * (size + HEADER_H) - HEADER_H - MIRROR_SIDE - READOUT_GAP;
}

/**
 * Re-lay `slots` into groups: group order, a GROUP_GAP between groups, a title strip above every run of boxes, wrapping to a row above
 * when a row is full (as the flat bar does). The sim-facing fields of every slot (cmd, touch, progress, note) are untouched, so the one
 * cooldown renderer, the click commands and the touch overlays work as before. Pure.
 */
export function groupSlots(slots: readonly ActionSlot[], k?: number): GroupedBar {
  const size = slotSide(k);
  const rowH = size + HEADER_H;
  const y0 = Math.min(BAR_Y + 1, LOGICAL_HEIGHT - size - 1);
  const out: ActionSlot[] = [];
  const headers: GroupHeader[] = [];
  let row = 0;
  let x = 1;
  for (const g of GROUP_ORDER) {
    const members = slots.filter((s) => groupOf(s.kind) === g);
    if (members.length === 0) continue;
    if (x > 1) x += GROUP_GAP;
    let start = x;
    let count = 0;
    const close = (): void => {
      if (count > 0) headers.push({ group: g, text: GROUP_TITLE[g], x: start, y: y0 - row * rowH - HEADER_H, w: count * size });
    };
    for (const s of members) {
      if (x + size > LOGICAL_W) {
        close();
        row++;
        x = 1;
        start = 1;
        count = 0;
      }
      out.push({ ...s, x, y: y0 - row * rowH, size });
      x += size;
      count++;
    }
    close();
  }
  const top = Math.min(BAR_Y, ...headers.map((h) => h.y)) - 2;
  return { slots: out, headers, top };
}
