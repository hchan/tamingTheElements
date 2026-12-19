import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Route {
  job: string;
  placement: string;
  fallback?: string;
  group?: string;
  note?: string;
}
const data = JSON.parse(readFileSync('tools/ci/offload-routes.json', 'utf8')) as { placements: string[]; routes: Route[] };

describe('offload-routes.json', () => {
  it('has unique jobs and known placements', () => {
    const jobs = data.routes.map((r) => r.job);
    expect(new Set(jobs).size).toBe(jobs.length);
    for (const r of data.routes) expect(data.placements).toContain(r.placement);
  });
  it('only pc-first rows have a fallback, and it is mac', () => {
    for (const r of data.routes) {
      if (r.placement === 'pc-first') expect(r.fallback).toBe('mac');
      else expect(r.fallback).toBeUndefined();
    }
  });
  it('keeps long browser jobs PC only', () => {
    const by = new Map(data.routes.map((r) => [r.job, r]));
    for (const j of ['e2e:full', 'e2e:flake', 'gate:long', 'e2e:short']) expect(by.get(j)?.placement).toBe('pc');
    expect(by.get('e2e:short')?.placement).toBe('pc');
    expect(by.get('e2e:short')?.fallback).toBeUndefined();
    expect(by.get('gate:push')?.placement).toBe('pc-first');
  });
  it('keeps the plan routing for GPU and Mac jobs', () => {
    const by = new Map(data.routes.map((r) => [r.job, r]));
    for (const j of ['sdxl-base-1024', 'sd-turbo-20step']) expect(by.get(j)?.placement).toBe('pc');
    for (const j of ['sdxl-turbo-4step-512', 'img2img-512', 'visual', 'test:browser', 'golden:record', 'gate:commit']) {
      expect(by.get(j)?.placement).toBe('mac');
    }
  });
  it('wires the check:builder and gate:fast routes (the route policy was once unused, so builders ran vitest on the Mac)', () => {
    const cb = readFileSync('tools/ci/check-builder.ts', 'utf8');
    expect(cb).toContain("from './check-builder-route'");
    expect(cb).toContain('runOnPc(');
    expect(readFileSync('tools/ci/gate-fast.ts', 'utf8')).toContain('remoteConfigured(');
  });
  it('pins check:builder to risk rows on the PC and e2e:short to the queue first', () => {
    const by = new Map(data.routes.map((r) => [r.job, r]));
    expect(by.get('check:builder')?.note).toContain('PC for risk rows only');
    expect(by.get('e2e:short')?.note).toContain('queue-first');
  });
  it('routes the unit gate PC first through the existing gate-pc router, while gate:commit and goldens stay on the Mac', () => {
    const by = new Map(data.routes.map((r) => [r.job, r]));
    expect(by.get('unit-gate')?.placement).toBe('pc-first');
    expect(by.get('unit-gate')?.fallback).toBe('mac');
    for (const j of ['gate:commit', 'golden:record', 'replay:verify']) expect(by.get(j)?.placement).toBe('mac');
    const gp = readFileSync('tools/ci/gate-pc.ts', 'utf8');
    expect(gp).toContain('export async function runOnPc(');
    expect(gp).toContain('cpu-short');
  });
  it('gives every measure route the cpu group (measure jobs run in the job server cpu group)', () => {
    const measure = data.routes.filter((r) => r.placement === 'measure');
    expect(measure.map((r) => r.job)).toEqual(['balance:compare', 'sim:match', 'fun:*', 'ability:*', 'assets:bake']);
    for (const r of measure) expect(r.group, `${r.job} needs group "cpu"`).toBe('cpu');
    for (const r of data.routes) if (r.placement !== 'measure') expect(r.group).toBeUndefined();
  });
});
