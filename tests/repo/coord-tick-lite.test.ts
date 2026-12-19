import { describe, expect, it } from 'vitest';
import { liteLines, type LiteDeps } from '../../tools/ci/coord-tick-lite';

const big = 'x'.repeat(5_000_000);
const deps = (over: Partial<LiteDeps> = {}): LiteDeps => ({
  load1: () => 3.14,
  freeGb: () => 42,
  git: (a) => (a[0] === 'rev-list' ? '7\n' : 'abc1234\n'),
  tail: () => `${big}\nlast runner line`,
  read: (p) => (p.endsWith('mq.queue') ? '# c\nrow1\nrow2\n' : JSON.stringify({ state: 'green', sha: '1234567890abc', lastGreenSha: '1234567890abc', updatedAt: 't' })),
  list: () => ['a.json', 'b.json'],
  commonDir: '/g',
  mqDir: '/m',
  ...over,
});

describe('coord:tick-lite', () => {
  it('prints every section even with huge stubbed child output', () => {
    const l = liteLines(deps());
    expect(l).toHaveLength(6);
    const all = l.join('\n');
    expect(all).toContain('7 ahead of origin/main');
    expect(all).toContain('2 queued; last log line: last runner line');
    expect(all).toContain('live claims: 2');
    expect(all).toContain('pc gate: green');
  });
  it('a failing section prints its own error line and the rest continue', () => {
    const l = liteLines(deps({ git: () => { throw new Error('ENOBUFS'); }, read: () => '{bad' }));
    expect(l).toHaveLength(6);
    expect(l.filter((x) => x.includes('ERROR'))).toHaveLength(2);
    expect(l[0]).toContain('load1 3.1');
    expect(l[1]).toContain('free disk 42');
  });
  it('never prints hosts, IPs or home paths', () => {
    const l = liteLines(deps({ tail: () => 'ssh me@10.1.2.3 failed at /Users/bob/x' })).join('\n');
    expect(l).not.toMatch(/10\.1\.2\.3|\/Users\/bob/);
  });
});
