import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decidePlacement, fallbackAfterPc } from '../../tools/ci/check-builder-route';

const ok = { remoteConfigured: true, pcReachable: true, treeCommitted: true };

describe('check:builder routing', () => {
  it('is a pc-first row with a Mac fallback in offload-routes.json', () => {
    const d = JSON.parse(readFileSync('tools/ci/offload-routes.json', 'utf8')) as { routes: { job: string; placement: string; fallback?: string }[] };
    const r = d.routes.find((x) => x.job === 'check:builder');
    expect(r?.placement).toBe('pc-first');
    expect(r?.fallback).toBe('mac');
  });
  it('goes to the PC only when configured, reachable and committed', () => {
    expect(decidePlacement(ok).placement).toBe('pc');
    expect(decidePlacement({ ...ok, remoteConfigured: false }).placement).toBe('mac');
    expect(decidePlacement({ ...ok, pcReachable: false }).placement).toBe('mac');
    expect(decidePlacement({ ...ok, treeCommitted: false }).placement).toBe('mac');
    expect(decidePlacement({ ...ok, forceMac: true }).placement).toBe('mac');
  });
  it('falls back to the Mac only when the PC ran nothing; a red is final', () => {
    expect(fallbackAfterPc(94)).toBe('mac');
    expect(fallbackAfterPc(95)).toBe('mac');
    expect(fallbackAfterPc(1)).toBeNull();
    expect(fallbackAfterPc(0)).toBeNull();
  });
  it('keeps hosts out of the routing sources', () => {
    for (const f of ['tools/ci/check-builder-route.ts', 'tools/ci/offload-routes.json']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
    }
  });
  it('--pc-only never places on the Mac and never falls back after 94/95', () => {
    expect(decidePlacement({ ...ok, pcOnly: true }).placement).toBe('pc');
    expect(decidePlacement({ ...ok, pcOnly: true, remoteConfigured: false }).placement).toBe('none');
    expect(decidePlacement({ ...ok, pcOnly: true, treeCommitted: false }).placement).toBe('none');
    expect(decidePlacement({ ...ok, pcOnly: true, pcReachable: false }).placement).toBe('none');
    expect(fallbackAfterPc(94, true)).toBeNull();
    expect(fallbackAfterPc(95, true)).toBeNull();
    expect(fallbackAfterPc(94)).toBe('mac');
  });
  it('sends only risk rows to the PC', () => {
    expect(decidePlacement({ ...ok, forceMac: false, risky: false }).placement).toBe('mac');
    expect(decidePlacement({ ...ok, risky: true }).placement).toBe('pc');
    expect(decidePlacement({ ...ok, risky: false, pcOnly: true }).placement).toBe('mac');
  });
});
