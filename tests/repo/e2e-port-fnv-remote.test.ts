import { describe, expect, it } from 'vitest';
import { PORT_BASE, PORT_SPAN, defaultE2ePort, fnv1a } from '../../tools/ci/e2e-port';
import { remoteAlias } from '../../tools/ci/redact';

describe('fnv1a', () => {
  it('matches published FNV-1a 32-bit vectors', () => {
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });
  it('is deterministic, unsigned and input-sensitive', () => {
    expect(fnv1a('/x/y')).toBe(fnv1a('/x/y'));
    expect(fnv1a('/x/y')).not.toBe(fnv1a('/x/z'));
    expect(fnv1a('ÿ中')).toBeGreaterThanOrEqual(0);
  });
  it('keeps default ports inside the per-checkout range', () => {
    for (const d of ['/a', '/b/c', 'rel/dir', '/Users/x/wt-1']) {
      const p = defaultE2ePort(d);
      expect(p).toBeGreaterThanOrEqual(PORT_BASE);
      expect(p).toBeLessThan(PORT_BASE + PORT_SPAN);
    }
  });
});

describe('remoteAlias env path', () => {
  it('returns trimmed TTE_REMOTE without consulting git', () => {
    expect(remoteAlias({ TTE_REMOTE: '  pc-alias  ' }, '/nonexistent-dir')).toBe('pc-alias');
  });
});
