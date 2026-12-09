// Bakes a staged rig folder (gen-r24.py --stage output) into a scratch sheets folder, so a roster24 hero can be looked at without touching
// imgWorkArea/rigs or the committed frames:  tsx tools/assets/bake-staged.ts <rigsDir> <sheetsDir> [--check]
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runBake } from './bake-rig';

export interface BakeStagedArgs {
  rigsDir: string;
  sheetsDir: string;
  check: boolean;
}

/** Parses the CLI args (after node and the script); null unless exactly two positionals and at most one --check (any other flag is rejected). */
export function parseBakeStagedArgs(argv: readonly string[]): BakeStagedArgs | null {
  if (argv.some((a) => a.startsWith('-') && a !== '--check')) return null;
  const args = argv.filter((a) => a !== '--check');
  if (args.length !== 2 || argv.length - args.length > 1) return null;
  return { rigsDir: resolve(args[0] ?? ''), sheetsDir: resolve(args[1] ?? ''), check: argv.includes('--check') };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const parsed = parseBakeStagedArgs(process.argv.slice(2));
  if (!parsed) {
    console.error('usage: tsx tools/assets/bake-staged.ts <rigsDir> <sheetsDir> [--check]');
    process.exit(2);
  }
  const r = runBake(parsed);
  (r.code === 0 ? console.log : console.error)(r.message);
  process.exit(r.code);
}
