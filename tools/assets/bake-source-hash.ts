// Pins a hash of the baker source next to BAKE_VERSION (tests/repo/bake-source-pin.test.ts).
// A baker code change without a BAKE_VERSION bump would let stale bakes pass `assets:bake --check`.
// Record after a bump (or for a change that cannot alter pixels): pnpm exec tsx tools/assets/bake-source-hash.ts --record
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BAKE_VERSION } from './bake-rig-types';

const here = dirname(fileURLToPath(import.meta.url));
const PIN_PATH = join(here, 'bake-source.pin.json');
/** Modules whose code decides baked pixels: the bake-rig*.ts family plus the PNG codec, sheet spec (re-export and real), pack-sheets and repo-root. */
const EXTRA = [
  'png-lite.ts',
  'sheet-spec.ts',
  'pack-sheets.ts',
  'write-atomic.ts', // file output only (gained a mode option); hashed because bake-rig.ts imports it
  '../repo-root.ts',
  '../../src/game/assets/sheet-spec.ts', // the real values; tools/assets/sheet-spec.ts only re-exports it
];

export function bakerSourceFiles(): string[] {
  const own = readdirSync(here).filter((f) => /^bake-rig.*\.ts$/.test(f));
  return [...own, ...EXTRA].sort();
}

export function bakerSourceHash(): string {
  const h = createHash('sha256');
  for (const f of bakerSourceFiles()) h.update(`${f}\n${readFileSync(join(here, f), 'utf8').replace(/\r\n/g, '\n')}\n`);
  return h.digest('hex');
}

export interface BakePin { bakeVersion: number; sourceHash: string }
export const readPin = (): BakePin => JSON.parse(readFileSync(PIN_PATH, 'utf8')) as BakePin;

const USAGE = 'usage: tsx tools/assets/bake-source-hash.ts --record   (rewrites bake-source.pin.json; --help shows this)';

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log(USAGE);
  } else if (args.length === 1 && args[0] === '--record') {
    const pin: BakePin = { bakeVersion: BAKE_VERSION, sourceHash: bakerSourceHash() };
    writeFileSync(PIN_PATH, `${JSON.stringify(pin, null, 2)}\n`);
    console.log(`recorded bake source pin: version ${pin.bakeVersion}, ${pin.sourceHash}`);
  } else {
    console.error(USAGE);
    process.exit(2);
  }
}
