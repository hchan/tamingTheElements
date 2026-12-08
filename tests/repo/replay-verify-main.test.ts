import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/replay-verify';

const FIXTURE = resolve('tests/fixtures/replays/arcade-1v1.replay.json');

describe('replay-verify main', () => {
  let dir = '';
  let lines: string[] = [];
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'replay-verify-'));
    lines = [];
    vi.spyOn(console, 'log').mockImplementation((m: unknown) => void lines.push(String(m)));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it('reports unreadable paths as FAIL and keeps checking later files', () => {
    const good = join(dir, 'good.replay.json');
    copyFileSync(FIXTURE, good);
    const missing = join(dir, 'missing.json');
    const sub = join(dir, 'a-directory');
    mkdirSync(sub);
    expect(main([missing, sub, good])).toBe(1);
    expect(lines.some((l) => l.startsWith(`FAIL ${missing}: ERROR `))).toBe(true);
    expect(lines.some((l) => l.startsWith(`FAIL ${sub}: ERROR `))).toBe(true);
    expect(lines.some((l) => l.startsWith(`PASS ${good}: `))).toBe(true);
  });

  it('exits 2 with no arguments', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(main([])).toBe(2);
    expect(err).toHaveBeenCalled();
  });
});
