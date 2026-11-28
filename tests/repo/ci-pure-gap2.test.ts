import { describe, expect, it } from 'vitest';
import { PORT_BASE, PORT_SPAN, defaultE2ePort, e2ePort, fnv1a } from '../../tools/ci/e2e-port';
import { dropFlags } from '../../tools/ci/e2e-route-lanes';

describe('fnv1a', () => {
  it('matches the published FNV-1a 32-bit vectors', () => {
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });
});

describe('e2ePort', () => {
  it('prefers E2E_PORT, else the per-checkout default inside the 7000-7899 range', () => {
    expect(e2ePort('/x/y', { E2E_PORT: '7960' })).toBe('7960');
    const p = Number(e2ePort('/x/y', {}));
    expect(p).toBe(defaultE2ePort('/x/y'));
    expect(p).toBeGreaterThanOrEqual(PORT_BASE);
    expect(p).toBeLessThan(PORT_BASE + PORT_SPAN);
  });
});

describe('dropFlags', () => {
  it('drops `--name v` and `--name=v` forms and keeps the rest in order', () => {
    expect(dropFlags(['a', '--repeat', '3', 'b', '--repeat=2', 'c'], ['--repeat'])).toEqual(['a', 'b', 'c']);
  });
  it('does not drop flags that merely share a prefix', () => {
    expect(dropFlags(['--repeat-each', '2', 'x'], ['--repeat'])).toEqual(['--repeat-each', '2', 'x']);
  });
  it('handles several names and an empty argv', () => {
    expect(dropFlags(['--a', '1', '--b=2', 'k'], ['--a', '--b'])).toEqual(['k']);
    expect(dropFlags([], ['--a'])).toEqual([]);
  });
});
