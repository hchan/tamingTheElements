import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { gatePlacement, readsPcGate } from '../../tools/ci/nightly-sim';
import { repoRoot as REPO } from './helpers/repo-root';

const base = join(REPO, '.scratch', 'nightly-sim-gate-placement-test');
mkdirSync(base, { recursive: true });
const root = mkdtempSync(join(base, 'fx-'));
afterAll(() => { rmSync(root, { recursive: true, force: true }); });

const repoWith = (name: string, routes?: string): string => {
  const dir = join(root, name);
  mkdirSync(join(dir, 'tools/ci'), { recursive: true });
  if (routes !== undefined) writeFileSync(join(dir, 'tools/ci/offload-routes.json'), routes);
  return dir;
};

describe('gatePlacement', () => {
  it('returns the placement of the gate:commit route', () => {
    const r = repoWith('pc', JSON.stringify({ routes: [{ job: 'x', placement: 'pc' }, { job: 'gate:commit', placement: 'mac' }] }));
    expect(gatePlacement(r)).toBe('mac');
  });
  it('returns unknown when there is no gate:commit route', () => {
    expect(gatePlacement(repoWith('nogate', JSON.stringify({ routes: [{ job: 'x', placement: 'pc' }] })))).toBe('unknown');
  });
  it('returns unknown when the route has no placement', () => {
    expect(gatePlacement(repoWith('noplace', JSON.stringify({ routes: [{ job: 'gate:commit' }] })))).toBe('unknown');
  });
  it('returns unknown when the file is missing', () => {
    expect(gatePlacement(repoWith('nofile'))).toBe('unknown');
  });
  it('returns unknown on invalid JSON or a missing routes array', () => {
    expect(gatePlacement(repoWith('badjson', '{nope'))).toBe('unknown');
    expect(gatePlacement(repoWith('noroutes', '{}'))).toBe('unknown');
  });
  it('reads a real placement from this repo', () => {
    expect(gatePlacement(REPO)).not.toBe('unknown');
  });
});

describe('readsPcGate', () => {
  const FILES = ['nightly-push.ts', 'nightly-collect-precheck.ts', 'nightly-diagnose.ts', 'nightly-diagnose-slot.ts', 'nightly-fix.ts', 'nightly-fix-loop.ts', 'nightly-fix-prep.ts'];
  it('reports false for every stage file when the directory is empty', () => {
    const r = readsPcGate(repoWith('empty'));
    expect(Object.keys(r).sort()).toEqual([...FILES].sort());
    expect(Object.values(r).some(Boolean)).toBe(false);
  });
  it('detects pc:gate and pc-gate mentions in any case, and ignores files without one', () => {
    const dir = repoWith('mentions');
    writeFileSync(join(dir, 'nightly-push.ts'), "run('pc:gate status')");
    writeFileSync(join(dir, 'nightly-fix.ts'), '// reads pc-gate-status.json');
    writeFileSync(join(dir, 'nightly-diagnose.ts'), 'PC-GATE');
    writeFileSync(join(dir, 'nightly-fix-loop.ts'), 'nothing relevant, pc gate with a space');
    const r = readsPcGate(dir);
    expect(r['nightly-push.ts']).toBe(true);
    expect(r['nightly-fix.ts']).toBe(true);
    expect(r['nightly-diagnose.ts']).toBe(true);
    expect(r['nightly-fix-loop.ts']).toBe(false);
    expect(r['nightly-fix-prep.ts']).toBe(false);
  });
});

describe('docs/PROCESS-FLOW.md Known gaps', () => {
  const doc = readFileSync(join(REPO, 'docs/PROCESS-FLOW.md'), 'utf8');
  const gaps = doc.slice(doc.indexOf('## Known gaps'));
  it('lists the stages that read pc:gate exactly as readsPcGate does', () => {
    const r = readsPcGate(join(REPO, 'tools/ci'));
    const bullet = gaps.split('\n').find((l) => l.startsWith('- ') && l.includes('readsPcGate')) ?? '';
    const [reads, not] = bullet.split('Three do not');
    for (const [file, yes] of Object.entries(r)) {
      expect({ file, inReads: (reads ?? '').includes(file) }).toEqual({ file, inReads: yes });
      expect({ file, inNot: (not ?? '').includes(file) }).toEqual({ file, inNot: !yes });
    }
  });
  it('agrees with OPTIMISTIC-CI.md that pc-gate-tick is installed', () => {
    const oci = readFileSync(join(REPO, 'docs/OPTIMISTIC-CI.md'), 'utf8');
    expect(oci).toMatch(/`dev\.tte\.pc-gate-tick`[^\n]*is installed/);
    expect(gaps).not.toMatch(/pc-gate-tick`[^\n]*uninstalled/);
  });
});
