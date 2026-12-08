import { describe, expect, it } from 'vitest';
import { hasSimYes } from '../../tools/ci/pool-check-next';
import { inferSim } from '../../tools/ci/pool-check-sim';

describe('body Sim-blocked: yes counts as sim', () => {
  const body = '---\nstatus: idea\n---\n\n# x\n\nplain text.\n\nSim-blocked: yes\n';
  it('hasSimYes reports a body Sim-blocked: yes idea without frontmatter sim', () => {
    expect(hasSimYes(body)).toBe(true);
    expect(hasSimYes('---\nstatus: idea\n---\nSim-blocked: no\n')).toBe(false);
  });
  it('inferSim yes, even over frontmatter sim: no', () => {
    expect(inferSim(body)).toBe('yes');
    expect(inferSim('---\nsim: no\n---\nSim-blocked: yes\n')).toBe('yes');
    expect(inferSim('---\nsim: no\n---\nSim-blocked: no\n')).toBe('no');
  });
});
