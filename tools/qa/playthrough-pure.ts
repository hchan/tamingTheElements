/** Pure helpers of tools/qa/playthrough.ts (no Playwright, no I/O) so unit tests can import them. */

export type Size = { width: number; height: number };

/** Screenshot path for a beat: `<out>/<beat>-<w>x<h>.png`. */
export function shotPath(out: string, name: string, size: Size): string {
  return `${out}/${name}-${String(size.width)}x${String(size.height)}.png`;
}

/** Page script: places two fighters apart, fills the player's bar, presses the super and steps `ticks`; `ko` leaves the foe at 1 HP. */
export function superScript(meId: number, foeId: number, ko: boolean, superBit: number, ticks: number): string {
  return `(() => { const a = window.__TTE__.arena; a.place(${String(meId)}, 300, 360, 0); a.place(${String(foeId)}, 900, 360, 4); a.setMeter(0, 1000); ${ko ? `a.setHp(${String(foeId)}, 1);` : ''} a.step(1, [${String(superBit)}, 0]); a.step(${String(ticks)}); })()`;
}

/** Page script: places two fighters apart, presses the primary attack for one tick and steps one more. */
export function swingScript(meId: number, foeId: number, primaryBit: number): string {
  return `(() => { const a = window.__TTE__.arena; a.place(${String(meId)}, 300, 360, 0); a.place(${String(foeId)}, 900, 360, 4); a.step(1, [${String(primaryBit)}, 0]); a.step(1); })()`;
}

/** True once the player has at least `wins` round wins (a missing rounds report counts as 0). */
export function roundsWon(rounds: { won: number[] } | undefined, wins: number): boolean {
  return (rounds?.won[0] ?? 0) >= wins;
}

/** Error text when the tag swap beat is not reached (the call must be exactly 'TAG!'), else undefined. */
export function tagSwapError(tag: { call: string } | undefined, size: Size): string | undefined {
  if (tag?.call === 'TAG!') return undefined;
  return `tag swap not reached at ${String(size.width)}x${String(size.height)}: ${JSON.stringify(tag)}`;
}
