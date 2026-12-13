// CLI arg parsing shared by assets:bake, assets:sheets and bake-staged: only a literal --check is a flag, anything else is rejected so a typo
// like --chek cannot turn a read-only check into a run that rewrites tracked sheets.

/** Parses argv (after node and the script): [] -> {check:false}, ['--check'] -> {check:true}, anything else -> null. */
export function parseCheckOnlyArgs(argv: readonly string[]): { check: boolean } | null {
  if (argv.length === 0) return { check: false };
  if (argv.length === 1 && argv[0] === '--check') return { check: true };
  return null;
}

/** Prints the usage line and exits 2; call before any work when parsing returned null. */
export function exitUsage(usage: string): never {
  console.error(`usage: ${usage}`);
  process.exit(2);
}

/** For generators that take no arguments: --help/-h alone -> 'help', no arguments -> 'run', anything else -> null. */
export function parseNoArgs(argv: readonly string[]): 'run' | 'help' | null {
  if (argv.length === 0) return 'run';
  if (argv.length === 1 && (argv[0] === '--help' || argv[0] === '-h')) return 'help';
  return null;
}

/** Call before any work: --help prints usage and exits 0, any other argument prints usage and exits 2. */
export function rejectArgs(argv: readonly string[], usage: string): void {
  const mode = parseNoArgs(argv);
  if (mode === 'run') return;
  if (mode === 'help') {
    console.log(`usage: ${usage} (takes no arguments)`);
    process.exit(0);
  }
  exitUsage(`${usage} (takes no arguments)`);
}
