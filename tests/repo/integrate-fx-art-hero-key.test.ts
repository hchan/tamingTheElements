import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../../tools/repo-root';
import { HEROES, heroFx } from '../../tools/assets/integrate-roster24-fx-art';

const PROTO_KEYS = ['constructor', 'toString', '__proto__', 'hasOwnProperty'];

describe('integrate-roster24-fx-art hero lookup', () => {
  it('returns undefined for Object.prototype keys', () => {
    for (const k of PROTO_KEYS) expect(heroFx(k), k).toBeUndefined();
  });
  it('returns the table entry for real heroes', () => {
    for (const k of Object.keys(HEROES)) expect(heroFx(k), k).toBe(HEROES[k]);
  });
  it('CLI exits 2 with usage for prototype keys', () => {
    for (const k of PROTO_KEYS) {
      const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/assets/integrate-roster24-fx-art.ts', k, '--check'], { cwd: repoRoot, encoding: 'utf8', timeout: 120_000 });
      expect(r.status, `${k}: ${r.stderr}`).toBe(2);
      expect(r.stderr).toContain('usage:');
    }
  });
});
