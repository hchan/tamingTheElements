// Synthesises every shipped sound from scratch (no samples, no model) and writes public/assets/{snd,audio}/*.{ogg,m4a}.
// Run: pnpm exec tsx tools/assets/sound-gen/generate.ts. Needs ffmpeg with libvorbis (FFMPEG=<path> if it is not on PATH).
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { repoRoot as root } from '../../repo-root';
import { rejectArgs } from '../bake-rig-args';
import { master, Mix, RATE } from './dsp';
import { SOUNDS, type Sound } from './sounds';

const CREDITS = `The sounds in this folder are original. They are synthesised from scratch (oscillators, noise, filters,
envelopes) by tools/assets/sound-gen/generate.ts, with no third-party material.
`;

export function render(s: Sound): Float32Array {
  const mix = new Mix(s.seconds, s.seed);
  s.recipe(mix);
  return master(mix, s.trim);
}

/** No metadata and no encoder stamp, and the same bytes on every run. */
const CLEAN = ['-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact'];
const FORMATS = { ogg: ['-c:a', 'libvorbis', '-q:a', '5'], m4a: ['-c:a', 'aac', '-b:a', '128k'] };

if (import.meta.main) {
  rejectArgs(process.argv.slice(2), 'tsx tools/assets/sound-gen/generate.ts');
  const ffmpeg = process.env['FFMPEG'] ?? 'ffmpeg';
  for (const s of SOUNDS) {
    const pcm = Buffer.from(render(s).buffer);
    for (const [ext, codec] of Object.entries(FORMATS)) {
      const out = resolve(root, 'public/assets', s.dir, `${s.name}.${ext}`);
      execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', ...codec, ...CLEAN, out], { input: pcm });
    }
  }
  for (const dir of ['snd', 'audio']) writeFileSync(resolve(root, 'public/assets', dir, 'CREDITS.txt'), CREDITS);
  console.log(`wrote ${SOUNDS.length} sounds as ogg and m4a`);
}
