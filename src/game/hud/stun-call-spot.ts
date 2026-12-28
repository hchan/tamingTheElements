import type Phaser from 'phaser';

/**
 * Keeps the low centre call (ASSIST, HYPER x2) off the stun line, which shares its row. The action bar publishes the line's box and the
 * call reads it. No other game imports: the FX sink loads this, and it is typechecked without the DOM.
 */

/** A box by its edges. */
export interface EdgeBox { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }

/** The one-player stun line ("Stunned 0.6s: ...") while it shows, in the Arena's world px, for the centre call that shares its row. */
const stunLines = new WeakMap<Phaser.Scene, EdgeBox>();

export function publishStunLine(arena: Phaser.Scene, box: EdgeBox | undefined): void {
  if (box) stunLines.set(arena, box);
  else stunLines.delete(arena);
}

export function stunLineOf(arena: Phaser.Scene): EdgeBox | undefined {
  return stunLines.get(arena);
}

/** Logical px between the stun line and a call beside it, and between the call and the edge of the view. */
const CALL_GAP = 16;

/**
 * Where a centre call (ASSIST, HYPER x2) `w` x `h` centred on (`x`, `y`) goes when the stun line is in its way: starting just past
 * the line's right end, on its own row (no higher over the fighters). `most` is the largest scale (pop included) at which it still
 * ends inside the view's `right` edge. Undefined: nothing in the way, the call stays centred. All in one coordinate space; `px` is one
 * logical screen px in it.
 */
export function callBesideStun(x: number, y: number, w: number, h: number, stun: EdgeBox | undefined, right: number, px = 1): { left: number; most: number } | undefined {
  if (!stun || !(x - w / 2 < stun.right && x + w / 2 > stun.left && y - h / 2 < stun.bottom && y + h / 2 > stun.top)) return undefined;
  const left = stun.right + CALL_GAP * px;
  const room = right - CALL_GAP * px - left;
  return room > 0 ? { left, most: room / w } : undefined;
}
