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

/** Playwright arguments for `argv` = [mode, ...extra]: mode projects plus forwarded extra args, a help text (`--help`/`-h` anywhere, or no mode; never cleans or spawns), or an error message. */
export function visualArgs(argv: readonly string[]): { args: readonly string[] } | { help: string } | { error: string } {
  const mode = argv[0] ?? '';
  const usage = `usage: tsx tools/visual/run.ts <${VISUAL_MODES.join('|')}> [playwright args]`;
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) return { help: usage };
  const projects = visualPlaywrightArgs(mode);
  if (projects === undefined) return { error: usage };
  return { args: [...projects, ...argv.slice(1)] };
}

/** Summary lines for a capture manifest, or one warning line when it is malformed. */
export function captureSummary(raw: string, out: string): string[] {
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return ['visual:capture warning: manifest.json is not valid JSON'];
  }
  const entries = typeof m === 'object' && m !== null ? (m as { entries?: unknown }).entries : undefined;
  if (!Array.isArray(entries)) return ['visual:capture warning: manifest.json has no entries array'];
  const files = entries.map((e) => String((e as { file?: unknown } | null)?.file ?? '?'));
  return [`\nvisual:capture wrote ${String(files.length)} screenshots to ${out}`, ...files.map((f) => `  ${f}`)];
}
