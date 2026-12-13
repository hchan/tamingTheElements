/** Lazy-loads the arena pan camera chunk and hands it to `mount`; a failed chunk load logs a warning and leaves the arena without pan (decoration only). */
export function loadArenaPan(mount: (m: typeof import('../fx/arena-pan')) => void): void {
  void import('../fx/arena-pan').then(mount).catch((e: unknown) => {
    console.warn('arena pan chunk failed to load; the arena runs without pan', e);
  });
}
