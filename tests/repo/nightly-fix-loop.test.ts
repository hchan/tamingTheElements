import { beforeEach, describe, expect, it, vi } from 'vitest';
import { attemptAndVerify } from '../../tools/ci/nightly-fix-attempt';
import { fixInner } from '../../tools/ci/nightly-fix-loop';
import { prepNight } from '../../tools/ci/nightly-fix-prep';
import type { FixDeps, FixOpts, Life } from '../../tools/ci/nightly-fix-types';

vi.mock('../../tools/ci/nightly-fix-prep', () => ({ prepNight: vi.fn() }));
vi.mock('../../tools/ci/nightly-fix-attempt', () => ({ attemptAndVerify: vi.fn() }));

const d = {} as FixDeps;
const opts = {} as FixOpts;
const life = {} as Life;

beforeEach(() => {
  vi.mocked(prepNight).mockReset();
  vi.mocked(attemptAndVerify).mockReset();
});

describe('fixInner', () => {
  it('returns a numeric prep result without attempting, including 0', () => {
    vi.mocked(prepNight).mockReturnValue(7);
    expect(fixInner(d, false, opts, [], life)).toBe(7);
    vi.mocked(prepNight).mockReturnValue(0);
    expect(fixInner(d, false, opts, [], life)).toBe(0);
    expect(attemptAndVerify).not.toHaveBeenCalled();
  });

  it('hands the prep context to attemptAndVerify and returns its exit code', () => {
    const ctx = { tag: 'ctx' } as never;
    vi.mocked(prepNight).mockReturnValue(ctx);
    vi.mocked(attemptAndVerify).mockReturnValue(3);
    expect(fixInner(d, false, opts, [], life)).toBe(3);
    expect(attemptAndVerify).toHaveBeenCalledWith(ctx);
  });

  it('forwards its arguments to prepNight unchanged', () => {
    vi.mocked(prepNight).mockReturnValue(1);
    const results = [] as never[];
    fixInner(d, true, opts, results, life);
    expect(prepNight).toHaveBeenCalledWith(d, true, opts, results, life);
  });
});
