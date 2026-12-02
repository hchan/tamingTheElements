import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildSpec, PC_SHOT_DIR, runPc } from '../../tools/ci/e2e-route';
import { pcShotDir } from '../../tools/ci/e2e-route-remote';
import type { Remote } from '../../tools/ci/pc-remote';
import { FAKE, makeDeps, okBody, P, sink } from './e2e-route-testkit';

const src = { sha: 'a'.repeat(40), bytes: 0 };

describe('PC screenshots (SHOT_DIR)', () => {
  it('buildSpec forwards SHOT_DIR to the job and fetches it back only when asked', () => {
    const on = buildSpec(P('run', 'a.spec.ts'), 'i-1', 'short', src, true);
    expect(on.env['SHOT_DIR']).toBe(pcShotDir('i-1'));
    expect(on.fetch).toContain(pcShotDir('i-1'));
    expect(on.fetch).not.toContain(PC_SHOT_DIR);
    const off = buildSpec(P('run', 'a.spec.ts'), 'i-1', 'short', src);
    expect(off.env['SHOT_DIR']).toBeUndefined();
    expect(off.fetch).not.toContain(pcShotDir('i-1'));
  });

  it('buildSpec forwards SHOT_TAG to the job only when set', () => {
    expect(buildSpec(P('run', 'a.spec.ts'), 'i-1', 'short', src, true, '-after').env['SHOT_TAG']).toBe('-after');
    expect(buildSpec(P('run', 'a.spec.ts'), 'i-1', 'short', src, true).env['SHOT_TAG']).toBeUndefined();
  });

  describe('against the fake ssh', () => {
    let root: string;
    let saved: NodeJS.ProcessEnv;
    let remote: Remote;
    beforeEach(() => {
      mkdirSync('.scratch', { recursive: true });
      root = resolve(mkdtempSync(join('.scratch', 'shots-')));
      mkdirSync(join(root, 'home'));
      saved = { ...process.env };
      process.env['HOME'] = join(root, 'home');
      remote = { alias: `shots-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
    });
    afterEach(() => {
      process.env = saved;
      rmSync(root, { recursive: true, force: true });
    });

    it('copies screenshots of a passing run into the local SHOT_DIR', async () => {
      // A stale shot from an earlier job sits in the shared PC dir next to this job's own subdir: only the own one comes back.
      const body = `${okBody}\nid=$(basename "$PWD")\nmkdir -p out/fetch/${PC_SHOT_DIR}/other-job out/fetch/${PC_SHOT_DIR}/$id\necho stale > out/fetch/${PC_SHOT_DIR}/stale.png\necho stale > out/fetch/${PC_SHOT_DIR}/other-job/old.png\necho png > out/fetch/${PC_SHOT_DIR}/$id/own-fire.png`;
      const out = sink();
      const code = await runPc(P('run', '--pc', 'a.spec.ts'), { SHOT_DIR: '.scratch/e2e-shots' }, root, makeDeps(remote, body, out));
      expect(code).toBe(0);
      expect(readFileSync(join(root, '.scratch', 'e2e-shots', 'own-fire.png'), 'utf8')).toBe('png\n');
      expect(existsSync(join(root, '.scratch', 'e2e-shots', 'stale.png'))).toBe(false);
      expect(existsSync(join(root, '.scratch', 'e2e-shots', 'old.png'))).toBe(false);
      expect(out.text()).toMatch(/shots: 1 copied from job \S+ to \.scratch\/e2e-shots/);
    });

    it('warns when SHOT_DIR is set and the job saved nothing', async () => {
      const out = sink();
      expect(await runPc(P('run', '--pc', 'a.spec.ts'), { SHOT_DIR: '.scratch/e2e-shots' }, root, makeDeps(remote, okBody, out))).toBe(0);
      expect(out.text()).toMatch(/WARN: .*shots: 0 copied from job/);
    });

    it('does nothing without SHOT_DIR', async () => {
      const body = `${okBody}\nmkdir -p out/fetch/${PC_SHOT_DIR}\necho png > out/fetch/${PC_SHOT_DIR}/x.png`;
      expect(await runPc(P('run', '--pc'), {}, root, makeDeps(remote, body))).toBe(0);
      expect(existsSync(join(root, '.scratch', 'e2e-shots'))).toBe(false);
    });
  });
});
