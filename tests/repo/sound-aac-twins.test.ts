import { readFileSync } from 'node:fs';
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
});
