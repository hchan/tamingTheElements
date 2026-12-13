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

/**
 * Error text for the first argv token that is not allowed, else undefined (usage exit 2 for the caller).
 * `bool` flags take no value; `valued` flags need one (`--base X` or `--base=X`, non-empty, not itself a `--flag`).
 * A bare `--` is skipped; any other token (typo flag or stray positional) is rejected.
 */
export function rejectUnknownFlags(argv: readonly string[], bool: readonly string[], valued: readonly string[] = []): string | undefined {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '';
    if (a === '--' || bool.includes(a)) continue;
    const eq = a.indexOf('=');
    const name = eq > 0 ? a.slice(0, eq) : a;
    if (valued.includes(name)) {
      if (eq > 0) {
        if (a.length === eq + 1) return `${name} needs a value`;
        continue;
      }
      const v = argv[i + 1];
      if (v === undefined || v === '' || v.startsWith('--')) return `${name} needs a value`;
      i++;
      continue;
    }
    return a.startsWith('--') ? `unknown flag ${a}` : `unexpected argument ${a}`;
  }
  return undefined;
}

/** Prints the error plus the usage line (give it as `usage: ...`) to stderr and returns exit code 2, or undefined when argv is fine. */
export function usageExit(argv: readonly string[], usage: string, bool: readonly string[], valued: readonly string[] = []): 2 | undefined {
  const err = rejectUnknownFlags(argv, bool, valued);
  if (err === undefined) return undefined;
  console.error(`${err}\n${usage}`);
  return 2;
}
