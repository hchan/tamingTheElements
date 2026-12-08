// Shared CLI helper: the value following a flag in an argv list.
/** Value after `name` in `argv` (name given verbatim, e.g. `--n`); undefined when absent or in last position. */
export function flagValue(argv: readonly string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}
