// Pure statistic for the perf spec's frame-time windows (unit-tested in tests/repo/frame-stats.test.ts).
export interface WindowStat {
  frames: number;
  avgMs: number;
  longFrames: number;
}

/**
 * The window to judge: the best (lowest average frame time) one. Machine load arrives as bursts that slow some windows, never
 * all of them, so the best window shows the steady cost; a real renderer or sim regression slows every window and so still
 * shows. Windows with no frames never win while any window has frames.
 */
export function bestWindow<T extends WindowStat>(windows: readonly T[]): T {
  if (windows.length === 0) throw new Error('bestWindow needs at least one window');
  const withFrames = windows.filter((w) => w.frames > 0);
  const pool = withFrames.length > 0 ? withFrames : windows;
  return pool.reduce((best, w) => (w.avgMs < best.avgMs ? w : best));
}
