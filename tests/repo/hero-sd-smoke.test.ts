import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const repo = resolve(__dirname, '../..');
const scratch = join(repo, '.scratch');
mkdirSync(scratch, { recursive: true });
const root = mkdtempSync(join(scratch, 'hero-sd-smoke-test-'));
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('hero-sd smoke.sh', () => {
  it('fails blockin determinism when blockin writes no files', () => {
    // Fake repo root so the script's output dirs stay inside the temp dir.
    const dir = join(root, 'tools/assets/hero-sd');
    mkdirSync(dir, { recursive: true });
    copyFileSync(join(repo, 'tools/assets/hero-sd/smoke.sh'), join(dir, 'smoke.sh'));
    mkdirSync(join(root, 'imgWorkArea/hero-sd/brazgor/blockin'), { recursive: true });
    const venv = join(root, 'venv');
    mkdirSync(join(venv, 'bin'), { recursive: true });
    const py = join(venv, 'bin/python');
    writeFileSync(py, '#!/bin/sh\nexit 0\n');
    chmodSync(py, 0o755);
    const r = spawnSync('sh', [join(dir, 'smoke.sh')], {
      env: { ...process.env, HERO_SD_VENV: venv },
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(r.stdout).toContain('FAIL blockin determinism');
    expect(r.stdout).not.toContain('PASS blockin determinism');
    expect(r.status).toBe(1);
  });
});
