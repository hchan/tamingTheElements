/**
 * Sim inference for `pool:check --next` (idea pool-check-infer-sim). An explicit front matter `sim: yes|no` wins; else a body that names src/core,
 * SIM_VERSION, golden(s), baselines or ability/balance data is yes; else a body with only vague sim words is unknown; else no.
 */
export type SimFlag = 'yes' | 'no' | 'unknown';

const EXPLICIT = /^(?:[\w-]+:[^\n]*\|\s*)?sim:\s*(yes|no)\b/im;
const SIM_YES = /SIM_VERSION|src\/core|\bgoldens?\b|\bbaselines?\b|balance:(?:record|compare)|golden:record|tests\/fixtures\/(?:replays|balance)|src\/data\/|\b(?:abilit(?:y|ies)|balance|hero|cooldown|damage)\s+(?:data|table|numbers|values|tuning)\b|\b(?:retune|rebalance)\b|sim slot|sim-changing/i;
const SIM_VAGUE = /\bsim(?:ulation)?\b|\bbalance\b|\babilit(?:y|ies)\b|\bdeterminis|\breplays?\b|\bcooldowns?\b/i;

export function inferSim(text: string): SimFlag {
  if (/^Sim-blocked:\s*yes\b/im.test(text)) return 'yes'; // body marker beats frontmatter `sim: no` (safer side)
  const m = EXPLICIT.exec(text);
  if (m) return m[1]!.toLowerCase() as 'yes' | 'no';
  if (SIM_YES.test(text)) return 'yes';
  return SIM_VAGUE.test(text) ? 'unknown' : 'no';
}
