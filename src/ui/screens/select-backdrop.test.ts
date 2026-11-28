import { beforeEach, describe, expect, it, vi } from 'vitest';

const applyBackdrop = vi.fn();
vi.mock('../../game/platform/splash-art', () => ({ applyBackdrop: (...a: unknown[]): unknown => applyBackdrop(...a) }));

import { elementBackdrop, leadBackdrop, resultBackdrop } from './select-backdrop';

interface Fake {
  node: HTMLElement;
  removed: ReturnType<typeof vi.fn>;
  dataset: Record<string, string | undefined>;
}
const fake = (): Fake => {
  const removed = vi.fn();
  const dataset: Record<string, string | undefined> = {};
  return { node: { style: { removeProperty: removed }, dataset } as unknown as HTMLElement, removed, dataset };
};

describe('select-backdrop', () => {
  beforeEach(() => applyBackdrop.mockClear());

  it('elementBackdrop applies the team backdrop for a real element', () => {
    const { node } = fake();
    elementBackdrop(node, 'fire');
    expect(applyBackdrop).toHaveBeenCalledWith(node, 'team', 'fire');
  });

  it('elementBackdrop clears the splash for void or empty and fetches nothing', () => {
    for (const el of ['void', '']) {
      const { node, removed, dataset } = fake();
      dataset['splash'] = 'x';
      elementBackdrop(node, el);
      expect(removed).toHaveBeenCalledWith('--splash-bg');
      expect(dataset['splash']).toBeUndefined();
    }
    expect(applyBackdrop).not.toHaveBeenCalled();
  });

  it('leadBackdrop treats an unknown hero as no element and skips a repeated lead', () => {
    const { node, removed, dataset } = fake();
    leadBackdrop(node, 'no-such-hero');
    expect(dataset['splashLead']).toBe('');
    expect(removed).toHaveBeenCalledTimes(1);
    leadBackdrop(node, 'no-such-hero');
    expect(removed).toHaveBeenCalledTimes(1);
    expect(applyBackdrop).not.toHaveBeenCalled();
  });

  it('resultBackdrop does nothing without a known hero', () => {
    resultBackdrop(fake().node, 'win', undefined);
    resultBackdrop(fake().node, 'win', 'no-such-hero');
    expect(applyBackdrop).not.toHaveBeenCalled();
  });
});
