import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { pidAlive, readOwner } from '../../tools/ci/browser-slot';
import { gitDirOf } from '../../tools/ci/e2e-port';

const dirs: string[] = [];
const tmp = (): string => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  const d = mkdtempSync(join(resolve('.scratch'), 'tte-slot-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('pidAlive', () => {
  it('is true for the current process', () => {
    expect(pidAlive(process.pid)).toBe(true);
  });
  it('is false for a pid that cannot exist', () => {
    expect(pidAlive(2 ** 22 + 12345)).toBe(false);
  });
});

describe('readOwner', () => {
  it('returns undefined when owner.json is missing', () => {
    expect(readOwner(tmp())).toBeUndefined();
  });
  it('returns undefined for malformed JSON', () => {
    const d = tmp();
    writeFileSync(join(d, 'owner.json'), '{nope');
    expect(readOwner(d)).toBeUndefined();
  });
  it('parses a valid owner.json', () => {
    const d = tmp();
    writeFileSync(join(d, 'owner.json'), JSON.stringify({ pid: 42, extra: 'x' }));
    expect(readOwner(d)).toMatchObject({ pid: 42 });
  });
});

describe('gitDirOf', () => {
  it('is undefined outside a git checkout', () => {
    // .scratch sits inside the parent checkout: stop git's upward search at the fixture's parent
    const d = tmp();
    const prev = process.env.GIT_CEILING_DIRECTORIES;
    process.env.GIT_CEILING_DIRECTORIES = dirname(d);
    try {
      expect(gitDirOf(d)).toBeUndefined();
    } finally {
      if (prev === undefined) delete process.env.GIT_CEILING_DIRECTORIES;
      else process.env.GIT_CEILING_DIRECTORIES = prev;
    }
  });
});
