import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SIM_MARKER, assertWipeable } from '../../tools/ci/nightly-sim';

const base = join(resolve(import.meta.dirname, '../..'), '.scratch', 'assert-wipeable-test');
mkdirSync(base, { recursive: true });
const fresh = (): string => mkdtempSync(join(base, 'case-'));
// A repo root unrelated to the candidate, so only the check under test can fire.
const OTHER_REPO = '/nonexistent-tte-repo/checkout';
const REFUSE = /refusing to use this scratch root/;

describe('assertWipeable', () => {
  it('refuses the filesystem root', () => {
    expect(() => { assertWipeable('/', OTHER_REPO); }).toThrow(REFUSE);
  });

  it('refuses the home directory', () => {
    expect(() => { assertWipeable(homedir(), OTHER_REPO); }).toThrow(REFUSE);
  });

  it('refuses the repo root itself', () => {
    const repo = fresh();
    expect(() => { assertWipeable(repo, repo); }).toThrow(REFUSE);
  });

  it('refuses an ancestor of the repo root', () => {
    const parent = fresh();
    const repo = join(parent, 'a', 'repo');
    mkdirSync(repo, { recursive: true });
    expect(() => { assertWipeable(parent, repo); }).toThrow(REFUSE);
  });

  it('refuses a non-empty directory without the marker', () => {
    const dir = fresh();
    writeFileSync(join(dir, 'precious.txt'), 'x');
    expect(() => { assertWipeable(dir, OTHER_REPO); }).toThrow(/without \.nightly-sim-root/);
  });

  it('accepts an absent directory', () => {
    expect(() => { assertWipeable(join(fresh(), 'absent'), OTHER_REPO); }).not.toThrow();
  });

  it('accepts an empty directory', () => {
    expect(() => { assertWipeable(fresh(), OTHER_REPO); }).not.toThrow();
  });

  it('accepts a non-empty directory carrying the marker', () => {
    const dir = fresh();
    writeFileSync(join(dir, SIM_MARKER), 'm');
    writeFileSync(join(dir, 'other.txt'), 'x');
    expect(() => { assertWipeable(dir, OTHER_REPO); }).not.toThrow();
  });

  it('accepts a child of the repo root', () => {
    const repo = fresh();
    expect(() => { assertWipeable(join(repo, '.scratch', 'nightly-sim'), repo); }).not.toThrow();
  });
});
