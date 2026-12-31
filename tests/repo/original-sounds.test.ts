/**
 * Every shipped sound is one the repo synthesises (tools/assets/sound-gen), and carries no author, title or copyright
 * tag. The files it replaced had no licence record and some named other people.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../../src/game/assets/manifest.generated.json';
import { SOUNDS } from '../../tools/assets/sound-gen/sounds';

const ASSETS = resolve(import.meta.dirname, '../../public/assets');
const audio = readdirSync(ASSETS, { recursive: true, encoding: 'utf8' })
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => /\.(ogg|oga|opus|m4a|aac|mp3|wav|flac|webm)$/i.test(f))
  .sort();

/** The `KEY=value` comments of an Ogg Vorbis file (they sit in the second header packet). */
function oggComments(buf: Buffer): string[] {
  let p = buf.indexOf('\x03vorbis', 0, 'latin1') + 7;
  expect(p).toBeGreaterThan(7);
  p += 4 + buf.readUInt32LE(p); // vendor string
  const count = buf.readUInt32LE(p);
  p += 4;
  return Array.from({ length: count }, () => {
    const len = buf.readUInt32LE(p);
    const text = buf.toString('utf8', p + 4, p + 4 + len);
    p += 4 + len;
    return text;
  });
}

/** Byte length of every MP4 metadata item list: 8 is an empty one. */
function mp4ItemLists(buf: Buffer): number[] {
  const sizes: number[] = [];
  for (let i = buf.indexOf('ilst', 0, 'latin1'); i >= 4; i = buf.indexOf('ilst', i + 4, 'latin1')) sizes.push(buf.readUInt32BE(i - 4));
  return sizes;
}

describe('original sounds', () => {
  it('ships exactly the sounds the generator lists, each as Ogg and AAC', () => {
    const listed = SOUNDS.flatMap((s) => ['m4a', 'ogg'].map((ext) => `${s.dir}/${s.name}.${ext}`)).sort();
    expect(audio).toEqual(listed);
    for (const s of [...manifest.sounds, ...manifest.sfxSamples]) expect(listed, s.id).toContain(s.url);
  });

  it('has no metadata beyond the encoder stamp', () => {
    expect(audio.length).toBeGreaterThan(90);
    for (const f of audio) {
      const buf = readFileSync(resolve(ASSETS, f));
      if (f.endsWith('.ogg')) expect(oggComments(buf).filter((c) => !/^encoder=Lavc/i.test(c)), f).toEqual([]);
      else expect(mp4ItemLists(buf).filter((size) => size !== 8), f).toEqual([]);
    }
  });

  it('says beside the sounds that they are original', () => {
    for (const dir of new Set(SOUNDS.map((s) => s.dir))) {
      const credits = resolve(ASSETS, dir, 'CREDITS.txt');
      expect(existsSync(credits), dir).toBe(true);
      expect(readFileSync(credits, 'utf8'), dir).toContain('tools/assets/sound-gen/generate.ts');
    }
  });
});
