// Pure mode map for tools/visual/run.ts (kept apart so it can be unit tested without spawning Playwright).
const MODES: Record<string, readonly string[]> = {
  capture: ['--project=capture', '--project=videos'],
  pacing: ['--project=pacing'],
  abilities: ['--project=abilities'],
  stills: ['--project=stills'],
  regress: ['--project=regression'],
  update: ['--project=regression', '--update-snapshots'],
};

export const VISUAL_MODES: readonly string[] = Object.keys(MODES);

/** Playwright arguments for a visual mode, or undefined for an unknown mode. */
export function visualPlaywrightArgs(mode: string): readonly string[] | undefined {
  return Object.hasOwn(MODES, mode) ? MODES[mode] : undefined;
}

/** Only `capture` wipes the previous output folders before running. */
export function cleansOutput(mode: string): boolean {
  return mode === 'capture';
}
