import { describe, expect, it } from 'vitest';
import { headWarnAtSubmit } from '../../tools/ci/e2e-run-sha';

const SUBMIT = 'aaaaaaa1111111';
const MOVED = 'bbbbbbb2222222';

describe('headWarnAtSubmit (e2e-router-sha-at-submit-1220)', () => {
  it('does not warn when the run tested the submit-time HEAD, even though HEAD moved during the run', () => {
    expect(headWarnAtSubmit(SUBMIT, SUBMIT, MOVED)).toBeUndefined();
  });

  it('does not warn for a same-tree snapshot of the submit-time HEAD after HEAD moved', () => {
    expect(headWarnAtSubmit('ccccccc3333333', SUBMIT, MOVED, true)).toBeUndefined();
  });

  it('still warns when the run tested neither the submit-time HEAD nor its snapshot, and names the moved end HEAD', () => {
    const w = headWarnAtSubmit('ccccccc3333333', SUBMIT, MOVED, false);
    expect(w).toContain('NOT proof for HEAD');
    expect(w).toContain('worktree HEAD is aaaaaaa');
    expect(w).toContain('now bbbbbbb');
  });

  it('warns without the moved note when HEAD did not move', () => {
    expect(headWarnAtSubmit('ccccccc3333333', SUBMIT, SUBMIT)).not.toContain('moved');
  });
});
