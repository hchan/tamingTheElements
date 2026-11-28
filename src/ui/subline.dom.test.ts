// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { withSub } from './subline';

describe('withSub', () => {
  it('sets data-sub, bare aria-label and links the sr-only span via aria-describedby', () => {
    const btn = document.createElement('button');
    btn.textContent = 'Play';
    const span = withSub(btn, 'play', 'Play', 'Fight now');
    expect(btn.dataset.sub).toBe('Fight now');
    expect(btn.getAttribute('aria-label')).toBe('Play');
    expect(span.id).toBe('playSub');
    expect(span.className).toBe('srOnly');
    expect(span.textContent).toBe('Fight now');
    expect(btn.getAttribute('aria-describedby')).toBe(span.id);
  });
});
