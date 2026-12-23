import { describe, expect, it } from 'vitest';
import { orphanPrecheck, orphanPrecheckMessage, type TreeView } from '../../tools/ci/mq-add-orphan-precheck-pure';
import { MQ_ADD_ORPHAN_SPEC } from '../../tools/ci/mq-rc';

const rules = { broadAlways: [], areas: [{ specs: ['mapped.spec.ts'] }] };
const view = (specs: string[], r = rules): TreeView => ({ specs, rules: r, src: ['src/ui/hud.ts'] });
const preexisting = ['o1.spec.ts', 'o2.spec.ts', 'o3.spec.ts', 'o4.spec.ts', 'o5.spec.ts'];

describe('mq-add orphan precheck', () => {
  it('refuses a new unmapped spec when the orphan rule would go over the limit', () => {
    const main = view(['mapped.spec.ts', ...preexisting]);
    const r = orphanPrecheck(main, view([...main.specs, 'boot-profile.spec.ts']));
    expect(r.refuse).toBe(true);
    expect(r.added).toEqual(['boot-profile.spec.ts']);
    const msg = orphanPrecheckMessage('b', r.added, r.total);
    expect(msg).toContain('tests/e2e/boot-profile.spec.ts');
    expect(msg).toContain('tools/ci/touched-specs.json');
  });
  it('allows a new spec that the branch maps', () => {
    const main = view(['mapped.spec.ts', ...preexisting]);
    const mapped = { broadAlways: [], areas: [{ specs: ['mapped.spec.ts', 'boot-profile.spec.ts'] }] };
    expect(orphanPrecheck(main, view([...main.specs, 'boot-profile.spec.ts'], mapped)).refuse).toBe(false);
  });
  it('allows a new spec whose stem matches a src file', () => {
    const main = view(['mapped.spec.ts', ...preexisting]);
    expect(orphanPrecheck(main, view([...main.specs, 'hud.spec.ts'])).refuse).toBe(false);
  });
  it('never blocks on orphans that already exist on main', () => {
    const main = view(['mapped.spec.ts', ...preexisting, 'o6.spec.ts']);
    expect(orphanPrecheck(main, view(main.specs)).refuse).toBe(false);
  });
  it('allows a new orphan while the total stays within the limit', () => {
    const main = view(['mapped.spec.ts', 'o1.spec.ts']);
    expect(orphanPrecheck(main, view([...main.specs, 'o2.spec.ts'])).refuse).toBe(false);
  });
  it('uses exit 82', () => {
    expect(MQ_ADD_ORPHAN_SPEC).toBe(82);
  });
});
