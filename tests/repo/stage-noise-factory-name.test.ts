import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Phaser 4 registers the factory in lower case ('noisesimplex2d'); the camel-case name never existed, so the backdrop was never made.
// A one-off red in a full tests/repo run was never reproduced (idea stage-noise-factory-name-flake-1217), so every read reports cwd and path.
const PHASER_FACTORY = 'node_modules/phaser/src/gameobjects/noise/noisesimplex2d/NoiseSimplex2DFactory.js';
const STAGE_NOISE = 'src/game/fx/stage-noise.ts';

function read(path: string): string {
  try {
    return readFileSync(path, 'utf8');
  } catch (e) {
    throw new Error(`cannot read ${path} (cwd ${process.cwd()}): ${String(e)}`, { cause: e });
  }
}

it('stage-noise calls the factory name Phaser 4 really registers', () => {
  const phaser = read(PHASER_FACTORY);
  expect(phaser, `${PHASER_FACTORY} (${String(phaser.length)} chars) registers: ${phaser.match(/register\([^)]*/)?.[0] ?? 'no register call'}`).toContain("GameObjectFactory.register('noisesimplex2d'");
  const src = read(STAGE_NOISE);
  expect(src, `${STAGE_NOISE} (${String(src.length)} chars) uses: ${src.match(/add\.\w*noise\w*/i)?.[0] ?? 'no add.*noise call'}`).toContain('add.noisesimplex2d');
});
