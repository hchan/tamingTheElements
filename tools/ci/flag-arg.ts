// Shared CLI helper: the value following a flag in an argv list.
/**
 * Value of `name` in `argv` (name given verbatim, e.g. `--n`): the next token, or the part of `--n=5` after `=`.
 * undefined when absent, in last position, or when the next token is itself a `--flag`.
 */
export function flagValue(argv: readonly string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  if (i >= 0) {
    const v = argv[i + 1];
    return v === undefined || v.startsWith('--') ? undefined : v;
  }
  const prefix = `${name}=`;
  const eq = argv.find((a) => a.startsWith(prefix));
  return eq === undefined ? undefined : eq.slice(prefix.length);
}

/** Integer value of `name` in `argv`: only plain decimal digits count (`1e1`, `0x10`, ` 5`, empty give NaN); NaN when absent. */
export function intFlagValue(argv: readonly string[], name: string): number {
  const v = flagValue(argv, name);
  return v !== undefined && /^\d+$/.test(v) ? Number(v) : NaN;
}
