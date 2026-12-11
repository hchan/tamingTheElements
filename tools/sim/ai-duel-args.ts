// CLI argument parsing and validation for the ai:duel tool (tools/sim/ai-duel.ts).
import { parseArgs } from 'node:util';

export interface DuelArgs { aiLevel: number; seeds: number; teamSize: 1 | 2; json: boolean }

/** Raised for a bad CLI value; the message names the argument. */
export class DuelArgsError extends Error {}

export const USAGE = 'Usage: pnpm ai:duel [--ai-level 1..5] [--seeds N] [--team-size 1|2] [--json]';

/** Digit-only integer in [min, max]; anything else (empty, sign, decimal, exponent, hex, spaces) is rejected. */
function intArg(name: string, raw: string | undefined, def: number, min: number, max: number): number {
  if (raw === undefined) return def;
  const n = /^[0-9]+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new DuelArgsError(`--${name}: expected a whole number ${min}..${max}, got ${JSON.stringify(raw)}`);
  return n;
}

export function parseDuelArgs(argv: string[]): DuelArgs {
  let values: { 'ai-level'?: string; seeds?: string; 'team-size'?: string; json?: boolean };
  try {
    values = parseArgs({ args: argv, options: { 'ai-level': { type: 'string' }, seeds: { type: 'string' }, 'team-size': { type: 'string' }, json: { type: 'boolean' } } }).values;
  } catch (e) {
    // node's parser throws on a value that looks like a flag (e.g. "-1") or an unknown option; name the culprit.
    const msg = e instanceof Error ? e.message : String(e);
    const m = /--([a-z-]+)/.exec(msg);
    throw new DuelArgsError(`${m ? `--${m[1]}` : 'arguments'}: ${msg}`);
  }
  const aiLevel = intArg('ai-level', values['ai-level'], 4, 1, 5);
  const seeds = intArg('seeds', values.seeds, 4, 1, 100000);
  const teamSize = intArg('team-size', values['team-size'], 1, 1, 2) as 1 | 2;
  return { aiLevel, seeds, teamSize, json: values.json === true };
}
