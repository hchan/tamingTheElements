import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runPc } from '../../tools/ci/e2e-route';
import { ranShaOf, shaLine, shaMismatch } from '../../tools/ci/e2e-run-sha';
import type { Note } from '../../tools/ci/e2e-route-remote';
import type { Remote } from '../../tools/ci/pc-remote';
import { FAKE, makeDeps, okNoShaBody, P, sink } from './e2e-route-testkit';

describe('e2e run sha (pure)', () => {
  it('prints both shas and flags a mismatch', () => {
    expect(shaLine('abcdef0123', 'abcdef0')).toBe('e2e sha: requested abcdef0, ran abcdef0\n');
    expect(shaLine('b9b8891aaa', 'fdce7820bb')).toContain('requested b9b8891, ran fdce782 -- sha mismatch');
    expect(shaLine('b9b8891aaa', undefined)).toContain('ran unknown');
    expect(shaMismatch('abcdef0123', 'abcdef0')).toBe(false);
    expect(shaMismatch('b9b8891aaa', 'fdce7820bb')).toBe(true);
  });
  it('reads the recorded sha from status.json or meta.json', () => {
    mkdirSync('.scratch', { recursive: true });
    const dir = resolve(mkdtempSync(join('.scratch', 'sha-')));
    try {
      expect(ranShaOf(dir)).toBeUndefined();
      writeFileSync(join(dir, 'meta.json'), '{"sha":"fdce782"}');
      expect(ranShaOf(dir)).toBe('fdce782');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('runPc reports the sha the job ran', () => {
  let root: string;
  let saved: NodeJS.ProcessEnv;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'r4-')));
    mkdirSync(join(root, 'home'));
    saved = { ...process.env };
    process.env['HOME'] = join(root, 'home');
    remote = { alias: `r4-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    process.env = saved;
    rmSync(root, { recursive: true, force: true });
  });

  it('a job that ran another sha prints both and sets the mismatch note', async () => {
    const out = sink();
    const err = sink();
    const note: Note = {};
    const body = `${okNoShaBody}\necho '{"sha":"fdce7820000"}' > out/meta.json`;
    await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, makeDeps(remote, body, out, err), undefined, { note });
    expect(out.text()).toContain('e2e sha: requested abcdef0, ran fdce782 -- sha mismatch');
    expect(err.text()).toContain('WARNING: sha mismatch');
    expect(note.shaMismatch).toBe('requested abcdef0, ran fdce782');
  });

  it('a job that ran the requested sha is not flagged', async () => {
    const out = sink();
    const note: Note = {};
    const body = `${okNoShaBody}\necho '{"sha":"abcdef0"}' > out/meta.json`;
    await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, makeDeps(remote, body, out, sink()), undefined, { note });
    expect(out.text()).toContain('e2e sha: requested abcdef0, ran abcdef0\n');
    expect(note.shaMismatch).toBeUndefined();
  });

  it('a reused job that ran another sha on the same tree is not a mismatch; another tree still is', async () => {
    const body = `${okNoShaBody}\necho '{"sha":"fdce7820000"}' > out/meta.json`;
    for (const [ranTree, mismatch] of [['T', false], ['U', true]] as const) {
      const out = sink();
      const err = sink();
      const note: Note = { tree: 'T' };
      await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, { ...makeDeps(remote, body, out, err), treeOf: () => ranTree }, undefined, { note });
      expect(note.shaMismatch !== undefined).toBe(mismatch);
      expect(err.text().includes('WARNING: sha mismatch')).toBe(mismatch);
    }
  });
});
