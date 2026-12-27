// AI-knob override for the balance tools (`pnpm sim:match`, `pnpm balance:compare`): set TTE_AI_KNOBS to a comma list of
// knob names (`assist`, `hyperChain`) to turn on dark Arcade AI knobs the tool's ScriptedAI leaves at their defaults, so a flag that
// needs the AI to use it can be measured (`assist` ships on since SIM_VERSION 183, so naming it changes nothing). Absent or blank means no change
// (outputs stay byte-identical). Parsed like tools/sim/sim-flag-override.ts.
export const AI_KNOBS_ENV = 'TTE_AI_KNOBS';

export const AI_KNOB_NAMES = ['assist', 'hyperChain'] as const;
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

/** The override as a normalized comma list, or undefined when there is none: what reports record and print. */
export function aiKnobOverrideLabel(raw: string | undefined = process.env[AI_KNOBS_ENV]): string | undefined {
  const names = parseAiKnobOverride(raw);
  return names.length === 0 ? undefined : names.join(',');
}
