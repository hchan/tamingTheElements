// AI-knob override for the balance tools (`pnpm sim:match`, `pnpm balance:compare`): set TTE_AI_KNOBS to a comma list of
// knob names (AI_KNOB_NAMES) to turn on dark Arcade AI knobs the tool's ScriptedAI leaves at their defaults, so a flag that
// needs the AI to use it can be measured (`assist` ships on since SIM_VERSION 183, so naming it changes nothing). Absent or blank means no change
// (outputs stay byte-identical). `buffWalk`, `wallReach`, `snagRoom` and `rockRoom` are the four rules against standing still
// (idea computer-opponent-stands-still-1227), on since SIM_VERSION 185, so naming them changes nothing; `runMatch` applies them.
// `clinchStrike`, `firstMove`, `strikeReach`, `shotReach` and `lineStep` are the five rules of idea computer-uses-every-move-1228,
// on since SIM_VERSION 189, so naming them changes nothing. Parsed like tools/sim/sim-flag-override.ts.
import type { SharperFixes } from '../../src/core/agents/scripted-ai/arcade-sharper';
import type { StandStillFixes } from '../../src/core/agents/scripted-ai/arcade-stand-still';

export const AI_KNOBS_ENV = 'TTE_AI_KNOBS';

const STAND_STILL_KNOBS = ['buffWalk', 'wallReach', 'snagRoom', 'rockRoom'] as const satisfies readonly (keyof StandStillFixes)[];
const SHARPER_KNOBS = ['clinchStrike', 'firstMove', 'strikeReach', 'shotReach', 'lineStep'] as const satisfies readonly (keyof SharperFixes)[];
export const AI_KNOB_NAMES = ['assist', 'hyperChain', ...STAND_STILL_KNOBS, ...SHARPER_KNOBS] as const;
export type AiKnobName = (typeof AI_KNOB_NAMES)[number];

/** The knob names in the list (duplicates and unknown names throw); an empty list when raw is absent or blank. */
export function parseAiKnobOverride(raw: string | undefined): AiKnobName[] {
  const out: AiKnobName[] = [];
  if (raw === undefined) return out;
  for (const name of raw.split(',').map((p) => p.trim()).filter((p) => p !== '')) {
    if (!(AI_KNOB_NAMES as readonly string[]).includes(name)) throw new Error(`${AI_KNOBS_ENV}: unknown AI knob "${name}" (known: ${AI_KNOB_NAMES.join(', ')})`);
    if (out.includes(name as AiKnobName)) throw new Error(`${AI_KNOBS_ENV}: duplicate AI knob "${name}"`);
    out.push(name as AiKnobName);
  }
  return out;
}

/** Whether the assist call knob is forced on; false (the default knob) when there is no override. */
export function assistCallOverride(raw: string | undefined = process.env[AI_KNOBS_ENV]): boolean {
  return parseAiKnobOverride(raw).includes('assist');
}

/** Whether the chain knob (partner's super after its own) is forced on; false when there is no override. */
export function hyperChainOverride(raw: string | undefined = process.env[AI_KNOBS_ENV]): boolean {
  return parseAiKnobOverride(raw).includes('hyperChain');
}

/** The rules against standing still that are forced on (for `overrideStandStillFixes`); empty, so the shipped values, without an override. */
export function standStillOverride(raw: string | undefined = process.env[AI_KNOBS_ENV]): Partial<StandStillFixes> {
  const names = parseAiKnobOverride(raw);
  return Object.fromEntries(STAND_STILL_KNOBS.filter((k) => names.includes(k)).map((k) => [k, true]));
}

/** The rules of idea computer-uses-every-move-1228 that are forced on (for `overrideSharperFixes`); empty without an override. */
export function sharperOverride(raw: string | undefined = process.env[AI_KNOBS_ENV]): Partial<SharperFixes> {
  const names = parseAiKnobOverride(raw);
  return Object.fromEntries(SHARPER_KNOBS.filter((k) => names.includes(k)).map((k) => [k, true]));
}

/** The override as a normalized comma list, or undefined when there is none: what reports record and print. */
export function aiKnobOverrideLabel(raw: string | undefined = process.env[AI_KNOBS_ENV]): string | undefined {
  const names = parseAiKnobOverride(raw);
  return names.length === 0 ? undefined : names.join(',');
}
