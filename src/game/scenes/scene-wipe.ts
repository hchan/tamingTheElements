/** Short fade-in from black when the Arena starts, so the menu->Arena cut is not a hard pop. Purely visual. */
export const WIPE_MS = 200;
export const WIPE_MAX_MS = 250;

/** Duration of the wipe in ms; 0 means skip it (reduced motion). Clamped to WIPE_MAX_MS. */
export function wipeDuration(reducedMotion: boolean, ms: number = WIPE_MS): number {
  if (reducedMotion || !(ms > 0)) return 0;
  return Math.min(ms, WIPE_MAX_MS);
}

interface FadeCam {
  fadeIn(duration: number, r: number, g: number, b: number): unknown;
}

/** Starts the fade-in on a camera. Camera effects are driven by the render loop, not by timers the sim or e2e wait on. */
export function playSceneWipe(cam: FadeCam, reducedMotion: boolean): boolean {
  const ms = wipeDuration(reducedMotion);
  if (ms === 0) return false;
  cam.fadeIn(ms, 0, 0, 0);
  return true;
}

/** True when the Settings toggle or the OS asks for reduced motion; shared by every scene that wipes in. */
export function wipeReduced(prefReduce: boolean, osMatches: () => boolean): boolean {
  return prefReduce || osMatches();
}
