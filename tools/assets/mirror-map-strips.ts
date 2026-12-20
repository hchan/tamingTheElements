// Mirrors each 80 px frame (in place, frame order kept) of the named public/assets/img/map/<hero>.png strips.
// Run: pnpm exec tsx tools/assets/mirror-map-strips.ts nykra zephra abyssor abyssorLarge
// Why: these strips were painted looking left (mirror images of <hero>Large.png); the picker and HUD faces draw them unflipped.
// The mirror is its own inverse, so run it once per strip; tests/repo/strip-facing.test.ts fails when a strip is the wrong way round.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { decodePng, encodePng, type Image } from './png-lite';
import { repoRoot } from '../repo-root';
import { rejectArgs } from './bake-rig-args';

export const FRAME = 80;

/** A copy of `img` with every `frame`-wide column block mirrored left to right. */
export function mirrorFrames(img: Image, frame = FRAME): Image {
  const data = new Uint8Array(img.data.length);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const sx = Math.floor(x / frame) * frame + (frame - 1 - (x % frame));
      const s = (y * img.width + sx) * 4;
      data.set(img.data.subarray(s, s + 4), (y * img.width + x) * 4);
    }
  }
  return { width: img.width, height: img.height, data };
}

if (process.argv[1]?.endsWith('mirror-map-strips.ts')) {
  const heroes = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  // positional hero names only; any --flag (typo or --help) goes through rejectArgs
  rejectArgs(process.argv.slice(2).filter((a) => a.startsWith('-')), 'tsx tools/assets/mirror-map-strips.ts <hero>...');
  for (const hero of heroes) {
    const file = resolve(repoRoot, 'public/assets/img/map', `${hero}.png`);
    const img = decodePng(readFileSync(file));
    // a `<hero>Large` name is one painting (mirror the whole width); a plain name is an 80 px strip
    writeFileSync(file, encodePng(mirrorFrames(img, hero.endsWith('Large') ? img.width : FRAME)));
    console.log(`mirrored ${file}`);
  }
}
