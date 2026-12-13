import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EXIT_MARKERS, markersSuffix, parseMarkerGrep, rcWithMarkers, scanMarkers } from '../../tools/ci/mq-markers';
import { gitInit } from './helpers/git-fixture';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function repoWith(content: string): string {
  mkdirSync('.scratch', { recursive: true });
  const d = mkdtempSync(join('.scratch', 'mq-markers-'));
  dirs.push(d);
  gitInit(d);
  writeFileSync(join(d, 'f.txt'), content);
  spawnSync('git', ['add', 'f.txt'], { timeout: 60_000, cwd: d });
  return d;
}

describe('mq-markers', () => {
  it('reports markers=1 for a fixture file holding one marker', () => {
    const s = scanMarkers(repoWith(`ok\n${'<'.repeat(7)} HEAD\nx\n`));
    expect(s.count).toBe(1);
    expect(markersSuffix(s)).toBe('markers=1 first=f.txt:2');
    expect(rcWithMarkers(0, s)).toBe(EXIT_MARKERS);
  });
  it('reports markers=0 for a clean tree and keeps rc', () => {
    const s = scanMarkers(repoWith('fine\n'));
    expect(markersSuffix(s)).toBe('markers=0');
    expect(rcWithMarkers(0, s)).toBe(0);
    expect(rcWithMarkers(4, parseMarkerGrep('a:1:x'))).toBe(4);
  });
});
