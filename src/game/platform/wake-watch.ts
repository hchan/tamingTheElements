/**
 * A computer that sleeps (lid closed) often sends no blur and no hidden-tab event, and the frame clock may not count the
 * time asleep. The wall clock does, so a gap in it between two looks is the only sign.
 */
const LOOK_MS = 500;
/** No running page goes this long between two looks. */
export const SLEPT_MS = 10_000;

/** Calls `woke` on the first look after a sleep; returns the function that stops looking. */
export function onWake(woke: () => void): () => void {
  let last = Date.now();
  const id = setInterval(() => {
    const now = Date.now();
    const gap = now - last;
    last = now;
    if (gap >= SLEPT_MS) woke();
  }, LOOK_MS);
  return () => { clearInterval(id); };
}
