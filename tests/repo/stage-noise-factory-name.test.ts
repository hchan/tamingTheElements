import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Phaser 4 registers the factory in lower case ('noisesimplex2d'); the camel-case name never existed, so the backdrop was never made.
it('stage-noise calls the factory name Phaser 4 really registers', () => {
  const phaser = readFileSync('node_modules/phaser/src/gameobjects/noise/noisesimplex2d/NoiseSimplex2DFactory.js', 'utf8');
  expect(phaser).toContain("GameObjectFactory.register('noisesimplex2d'");
  expect(readFileSync('src/game/fx/stage-noise.ts', 'utf8')).toContain('add.noisesimplex2d');
});
