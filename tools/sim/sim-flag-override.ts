// Generic sim-flag override for the balance tools (`pnpm sim:match`, `pnpm balance:compare`): set TTE_SIM_FLAGS to a
// comma list of flag names (`withMagic`, or `withMagic=0`) to force them on top of what the tool already plays, so a
// new sim flag can be measured without a code change. Absent or blank means no change (outputs stay byte-identical).
import { FLAG_NAMES, type SimFlagName, type SimFlags } from '../../src/core/flags';

export const SIM_FLAGS_ENV = 'TTE_SIM_FLAGS';

const ON = new Set(['1', 'true', 'on']);
const OFF = new Set(['0', 'false', 'off']);

export function parseSimFlagOverride(raw: string | undefined): Partial<Record<SimFlagName, boolean>> {
  const out: Partial<Record<SimFlagName, boolean>> = {};
  if (raw === undefined) return out;
  for (const part of raw.split(',').map((p) => p.trim()).filter((p) => p !== '')) {
    const [name = '', value] = part.split('=') as [string, string | undefined];
    if (!(FLAG_NAMES as readonly string[]).includes(name)) {
      throw new Error(`${SIM_FLAGS_ENV}: unknown sim flag "${name}" (known: ${FLAG_NAMES.join(', ')})`);
    }
    if (value !== undefined && !ON.has(value) && !OFF.has(value)) throw new Error(`${SIM_FLAGS_ENV}: ${name}=${value} must be 1|0|true|false|on|off`);
    if (name in out) throw new Error(`${SIM_FLAGS_ENV}: duplicate flag "${name}"`);
    out[name as SimFlagName] = value === undefined || ON.has(value);
  }
  return out;
}

/** The flags with the override layered on; the same object when there is no override. */
export function applySimFlagOverride(flags: SimFlags, raw: string | undefined = process.env[SIM_FLAGS_ENV]): SimFlags {
  const o = parseSimFlagOverride(raw);
  return Object.keys(o).length === 0 ? flags : { ...flags, ...o };
}

/** The override as a normalized `name=1|0` list (parse order), or undefined when there is none: what reports record and print. */
export function simFlagOverrideLabel(raw: string | undefined = process.env[SIM_FLAGS_ENV]): string | undefined {
  const entries = Object.entries(parseSimFlagOverride(raw));
  return entries.length === 0 ? undefined : entries.map(([k, v]) => `${k}=${v ? '1' : '0'}`).join(',');
}
