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

/**
 * Reduced motion for a scene wipe; shared by every scene that wipes in. Pass the RESOLVED pref (`getPrefs().reduceMotion`:
 * the saved Settings choice, else the OS query), so an explicit "off" wins over a reduced-motion OS.
 */
export function wipeReduced(resolvedReduceMotion: boolean): boolean {
  return resolvedReduceMotion;
}

/** World Tour stage fade: a longer black fade-out when a stage ends and fade-in when the next starts (about 300-400 ms). */
export const STAGE_FADE_MS = 350;

/** Duration of the Tour stage fade in ms; 0 under reduced motion (an instant cut). */
export function stageFadeDuration(reducedMotion: boolean): number {
  return reducedMotion ? 0 : STAGE_FADE_MS;
}

interface FadeOutCam {
  fadeOut(duration: number, r: number, g: number, b: number): unknown;
}

/** Fades the Tour stage out to black; false (nothing started) under reduced motion. */
export function playStageFadeOut(cam: FadeOutCam, reducedMotion: boolean): boolean {
  const ms = stageFadeDuration(reducedMotion);
  if (ms === 0) return false;
  cam.fadeOut(ms, 0, 0, 0);
  return true;
}

/** Fades the Tour stage in from black; false under reduced motion. */
export function playStageFadeIn(cam: FadeCam, reducedMotion: boolean): boolean {
  const ms = stageFadeDuration(reducedMotion);
  if (ms === 0) return false;
  cam.fadeIn(ms, 0, 0, 0);
  return true;
}
