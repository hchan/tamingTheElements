import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { soundUrls } from '../../src/game/assets/load-list';
import manifest from '../../src/game/assets/manifest.generated.json';

/** Safari before 18.4 plays none of the Ogg sounds: each needs its AAC twin (tools/assets/snd-m4a.sh). */
describe('AAC twins of the fight sounds', () => {
  it('ships an MP4 audio file at every second address', () => {
    for (const s of manifest.sounds) {
      const [, aac] = soundUrls(s.url);
      expect(aac, s.id).toMatch(/\.m4a$/);
      const head = readFileSync(resolve(import.meta.dirname, '../../public/assets', aac ?? '')).subarray(4, 8);
      expect(head.toString('latin1'), s.id).toBe('ftyp');
    }
  });

  it('ships a twin beside every sampled cue', () => {
    for (const s of manifest.sfxSamples) {
      const head = readFileSync(resolve(import.meta.dirname, '../../public/assets', s.url.replace(/ogg$/, 'm4a'))).subarray(4, 8);
      expect(head.toString('latin1'), s.id).toBe('ftyp');
    }
  });

  it('has the Phaser loader pick the AAC address when the device reports no Ogg', () => {
    const require = createRequire(import.meta.url);
    const { getAudioURL } = require(resolve(import.meta.dirname, '../../node_modules/phaser/src/loader/filetypes/AudioFile.js')) as {
      getAudioURL: (game: unknown, urls: readonly string[]) => { url: string } | null;
    };
    const game = { device: { audio: { ogg: false, m4a: true } } };
    for (const s of manifest.sounds) expect(getAudioURL(game, soundUrls(s.url))?.url, s.id).toBe(soundUrls(s.url)[1]);
  });
});
