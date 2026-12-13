// Pure mode/output-path check for snag-trap-teams.mts (no sim imports, so tests can load it).
export const SNAG_TRAP_USAGE = `usage: tsx tools/sim/snag-trap-teams.mts snag <seeds> <out.json>
       tsx tools/sim/snag-trap-teams.mts teams|partners <2|3> <seeds> <out.json>   [--roster legacy|released|full]`;

export type SnagTrapModeResult = { ok: true; mode: 'snag' | 'teams' | 'partners' } | { ok: false; usage: string };

/** `args` = process.argv.slice(2) after `--roster` is removed. */
export function parseSnagTrapMode(args: (string | undefined)[]): SnagTrapModeResult {
  const mode = args[0];
  if (mode !== 'snag' && mode !== 'teams' && mode !== 'partners') return { ok: false, usage: `unknown or missing mode ${JSON.stringify(mode)}\n${SNAG_TRAP_USAGE}` };
  const outIdx = mode === 'snag' ? 2 : 3;
  const out = args[outIdx];
  if (out !== undefined && out.startsWith('-')) return { ok: false, usage: `output path looks like a flag: ${JSON.stringify(out)}\n${SNAG_TRAP_USAGE}` };
  return { ok: true, mode };
}
