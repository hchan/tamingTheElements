import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { pidAlive, readOwner } from '../../tools/ci/browser-slot';
import { gitDirOf } from '../../tools/ci/e2e-port';

const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'tte-slot-'));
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
    expect(gitDirOf(tmp())).toBeUndefined();
  });
});
