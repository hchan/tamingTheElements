/** The documented tester-mode cheat code (docs/TESTER-MODE.md): a key sequence on the main menu (Settings has a checkbox). */

/** Konami-style sequence, as `KeyboardEvent.code` values: Up Up Down Down Left Right Left Right B A. */
export const KONAMI: readonly string[] = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'KeyB',
  'KeyA',
];

/** Pure matcher step: the new progress (0..KONAMI.length) after `code`; a full match is returned as KONAMI.length. */
export function advanceKonami(progress: number, code: string): number {
  if (KONAMI[progress] === code) return progress + 1;
  // A wrong key falls back to the longest prefix of KONAMI that is also a suffix of the keys seen so far (KMP style).
  const seen = [...KONAMI.slice(0, progress), code];
  for (let k = Math.min(progress, KONAMI.length - 1) + 1; k > 0; k--) {
    if (KONAMI[k - 1] !== code) continue;
    if (KONAMI.slice(0, k - 1).every((c, j) => c === seen[seen.length - k + j])) return k;
  }
  return 0;
}
