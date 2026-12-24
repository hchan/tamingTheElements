import { describe, expect, it, vi } from 'vitest';
import { detectWebgl, hasWebgl } from './webgl-check';

const canvasWith = (ok: readonly string[]) => ({
  getContext: (id: string): unknown => (ok.includes(id) ? {} : null),
});

describe('webgl check', () => {
  it('accepts webgl2 or webgl', () => {
    expect(hasWebgl(canvasWith(['webgl2']))).toBe(true);
    expect(hasWebgl(canvasWith(['webgl']))).toBe(true);
  });
  it('rejects when no context is available', () => {
    expect(hasWebgl(canvasWith([]))).toBe(false);
  });
  it('rejects when getContext throws', () => {
    expect(
      hasWebgl({
        getContext: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe(false);
  });
  it('releases the probe context with loseContext', () => {
    let lost = 0;
    const gl = { getExtension: (n: string) => (n === 'WEBGL_lose_context' ? { loseContext: () => { lost++; } } : null) };
    expect(hasWebgl({ getContext: () => gl })).toBe(true);
    expect(lost).toBe(1);
  });
  it('forceNoWebgl wins and skips the probe', () => {
    let created = false;
    const make = () => {
      created = true;
      return canvasWith(['webgl2']);
    };
    expect(detectWebgl(true, make)).toBe(false);
    expect(created).toBe(false);
    expect(detectWebgl(false, make)).toBe(true);
  });
  it('probes once after a success: a later match start creates no context', async () => {
    vi.resetModules();
    const fresh = await import('./webgl-check');
    const make = vi.fn(() => canvasWith(['webgl2']));
    expect(fresh.detectWebgl(false, make)).toBe(true);
    expect(fresh.detectWebgl(false, make)).toBe(true);
    expect(make).toHaveBeenCalledTimes(1);
    expect(fresh.detectWebgl(true, make)).toBe(false);
  });
  it('retries after a failed probe', async () => {
    vi.resetModules();
    const fresh = await import('./webgl-check');
    expect(fresh.detectWebgl(false, () => canvasWith([]))).toBe(false);
    expect(fresh.detectWebgl(false, () => canvasWith(['webgl']))).toBe(true);
  });
});
