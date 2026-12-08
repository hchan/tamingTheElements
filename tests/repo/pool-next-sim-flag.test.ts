import { describe, expect, it } from 'vitest';
import { simFlag } from '../../tools/ci/pool-check-next';
import { nextOutput } from '../../tools/ci/pool-check';

describe('pool:check --next sim flag', () => {
  it('reads the front matter sim line', () => {
    expect(simFlag('---\nsim: yes\n---\nbody')).toBe('yes');
    expect(simFlag('---\nsim: no\n---\ntouches src/core')).toBe('no');
    expect(simFlag('---\nstatus: idea | sim: yes\n---\n')).toBe('yes');
  });
  it('infers yes from the body and unknown otherwise', () => {
    expect(simFlag('---\nstatus: idea\n---\nedit src/core/x.ts')).toBe('yes');
    expect(simFlag('Re-record the golden replays')).toBe('yes');
    expect(simFlag('---\nstatus: idea\n---\nplain docs change')).toBe('unknown');
  });
  it('prints sim=... per candidate line', () => {
    expect(nextOutput(undefined, [{ slug: 'a', cls: 'small', sim: 'no' }, { slug: 'b', cls: 'sim', kind: 'none', sim: 'yes' }]))
      .toBe('candidate a [small] sim=no\ncandidate b [sim] kind=none sim=yes');
  });
});
