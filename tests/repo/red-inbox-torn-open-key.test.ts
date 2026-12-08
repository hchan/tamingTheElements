import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeKey, openKey, openKeys, tornCount } from '../../tools/ci/red-inbox';

let dir = '';
let file = '';
beforeEach(() => {
  const base = join(process.cwd(), '.scratch');
  mkdirSync(base, { recursive: true });
  dir = mkdtempSync(join(base, 'red-inbox-'));
  file = join(dir, 'red-inbox.jsonl');
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const row = (key: string) => JSON.stringify({ key, firstAt: 'a', lastAt: 'a', detail: 'd' });

describe('tornCount', () => {
  it('is 0 for a missing file and for an empty or blank file', () => {
    expect(tornCount(file)).toBe(0);
    writeFileSync(file, '\n  \n');
    expect(tornCount(file)).toBe(0);
  });

  it('does not count valid lines', () => {
    writeFileSync(file, `${row('a')}\n${row('b')}\n`);
    expect(tornCount(file)).toBe(0);
  });

  it('counts torn JSON, non-object lines and rows without a string key', () => {
    writeFileSync(file, `${row('a')}\n{"key":"b","firs\nnull\n{"key":5}\n[1]\n${row('c')}\n`);
    expect(tornCount(file)).toBe(4);
    expect(openKeys(file).map((r) => r.key).sort()).toEqual(['a', 'c']);
  });
});

describe('openKey', () => {
  it('writes a row for a new key and ignores a repeat of the same key', () => {
    expect(openKey(file, 'k1', 't1', 'first')).toBe(true);
    expect(openKey(file, 'k1', 't2', 'again')).toBe(false);
    expect(readFileSync(file, 'utf8').trim().split('\n')).toHaveLength(1);
    expect(openKeys(file)[0]).toMatchObject({ key: 'k1', firstAt: 't1', lastAt: 't1', detail: 'first' });
  });

  it('treats a different key as a separate alarm', () => {
    expect(openKey(file, 'spec-a.ts::t', 't1', 'x')).toBe(true);
    expect(openKey(file, 'spec-b.ts::t', 't1', 'x')).toBe(true);
    expect(openKey(file, 'spec-a.ts::u', 't1', 'x')).toBe(true);
    expect(openKeys(file)).toHaveLength(3);
  });

  it('does not normalise the key (case and whitespace differ)', () => {
    expect(openKey(file, 'K', 't', 'x')).toBe(true);
    expect(openKey(file, 'k', 't', 'x')).toBe(true);
    expect(openKey(file, 'k ', 't', 'x')).toBe(true);
  });

  it('opens a fresh row after the key was closed', () => {
    expect(openKey(file, 'k', 't1', 'x')).toBe(true);
    expect(closeKey(file, 'k', 't2', 'verdict')).toBe(true);
    expect(openKeys(file)).toHaveLength(0);
    expect(openKey(file, 'k', 't3', 'x')).toBe(true);
    expect(openKeys(file)[0]?.firstAt).toBe('t3');
  });
});
