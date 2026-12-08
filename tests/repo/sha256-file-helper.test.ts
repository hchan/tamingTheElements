import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { sha256File } from './helpers/sha256-file';

it('sha256File hashes file bytes (sha256 of "abc")', () => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  const p = join(mkdtempSync(join(resolve('.scratch'), 'sha256-')), 'f.txt');
  writeFileSync(p, 'abc');
  expect(sha256File(p)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
