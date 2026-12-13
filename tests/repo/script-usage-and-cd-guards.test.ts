import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

// Idea: script-usage-and-cd-guards.
const tracked = spawnSync('git', ['ls-files', 'tools/**/*.sh'], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 })
  .stdout.split('\n')
  .filter(Boolean);

describe('tracked tools shell scripts', () => {
  it('finds scripts to check', () => {
    expect(tracked.length).toBeGreaterThan(5);
  });
  it('contain no literal /Users/ path outside comments', () => {
    const bad: string[] = [];
    for (const f of tracked) {
      readFileSync(join(ROOT, f), 'utf8')
        .split('\n')
        .forEach((l, i) => {
          if (!l.trim().startsWith('#') && /(^|[\s"'=])\/Users\//.test(l)) bad.push(`${f}:${String(i + 1)}`);
        });
    }
    expect(bad).toEqual([]);
  });
  it('guard every bare cd with || exit / || return, or set -e', () => {
    const bad: string[] = [];
    for (const f of tracked) {
      const src = readFileSync(join(ROOT, f), 'utf8');
      if (/^set -[a-z]*e/m.test(src)) continue;
      src.split('\n').forEach((l, i) => {
        if (/^\s*cd\s/.test(l) && !/\|\|\s*(exit|return)\b/.test(l) && !/&&/.test(l)) bad.push(`${f}:${String(i + 1)}`);
      });
    }
    expect(bad).toEqual([]);
  });
});

mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/gen-sounds-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});
const GEN = join(ROOT, 'tools/gen/gen-ability-sounds.mjs');
const gen = (args: string[]) => spawnSync('node', [GEN, ...args], { encoding: 'utf8', timeout: 15000 });

describe('tools/gen/gen-ability-sounds.mjs', () => {
  it('prints usage and exits 2 without args', () => {
    const r = gen([]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage:');
  });
  it('exits 1 on a missing input and writes nothing', () => {
    const out = join(scratch, 'missing-out.json');
    expect(gen([join(scratch, 'nope.js'), out]).status).toBe(1);
    expect(existsSync(out)).toBe(false);
  });
  it('exits 1 on an empty input and leaves the output untouched', () => {
    const inp = join(scratch, 'empty.js');
    const out = join(scratch, 'empty-out.json');
    writeFileSync(inp, '');
    writeFileSync(out, 'KEEP');
    expect(gen([inp, out]).status).toBe(1);
    expect(readFileSync(out, 'utf8')).toBe('KEEP');
  });
  it('parses a small sample', () => {
    const inp = join(scratch, 'sample.js');
    const out = join(scratch, 'sample-out.json');
    writeFileSync(inp, "  spriteName: 'fire',\n  Global.playSound('boom');\n  spriteName: 'mute',\n");
    expect(gen([inp, out]).status).toBe(0);
    expect((JSON.parse(readFileSync(out, "utf8")) as { sounds: unknown }).sounds).toEqual({ fire: 'boom', mute: null });
  });
});
