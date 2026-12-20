import { describe, expect, it } from 'vitest';
import { ensureNodeModules, type NodeModulesDeps } from '../../tools/ci/link-node-modules';

function deps(over: Partial<NodeModulesDeps>): NodeModulesDeps & { links: string[] } {
  const links: string[] = [];
  return { links, exists: () => false, commonDir: () => '/main/.git', symlink: (t, p) => { links.push(`${p}->${t}`); }, ...over };
}

describe('check:builder links node_modules', () => {
  it('does nothing when node_modules exists', () => {
    const d = deps({ exists: () => true });
    expect(ensureNodeModules('/wt', d)).toEqual({ ok: true });
    expect(d.links).toEqual([]);
  });
  it('symlinks the main checkout node_modules when missing', () => {
    const d = deps({ exists: (p) => p === '/main/node_modules' });
    expect(ensureNodeModules('/wt', d)).toEqual({ ok: true, linked: '/main/node_modules' });
    expect(d.links).toEqual(['/wt/node_modules->/main/node_modules']);
  });
  it('returns a one-line message when main has no node_modules', () => {
    const r = ensureNodeModules('/wt', deps({}));
    expect(r.ok).toBe(false);
    expect(r.message).toContain('node_modules');
    expect(r.message).not.toContain('\n');
  });
  it('returns a one-line message when git fails', () => {
    const r = ensureNodeModules('/wt', deps({ commonDir: () => { throw new Error('x'); } }));
    expect(r.ok).toBe(false);
    expect(r.message).not.toContain('\n');
  });
});
