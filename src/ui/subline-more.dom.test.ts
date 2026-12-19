// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { withSub } from './subline';

describe('withSub extra pins', () => {
  it('leaves the visible button text alone and does not attach the span itself', () => {
    const btn = document.createElement('button');
    btn.textContent = 'Go';
    const span = withSub(btn, 'go', 'Go', 'Start the fight');
    expect(btn.textContent).toBe('Go');
    expect(btn.childElementCount).toBe(0);
    expect(span.parentElement).toBeNull();
    expect(span.tagName).toBe('SPAN');
  });

  it('the returned span resolves through aria-describedby once the caller appends it', () => {
    const host = document.createElement('div');
    const btn = document.createElement('button');
    const span = withSub(btn, 'opt', 'Options', 'Change settings');
    host.append(btn, span);
    document.body.append(host);
    const id = btn.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(id)).toBe(span);
    expect(id).toBe('optSub');
    host.remove();
  });

  it('keeps label and sub distinct and handles a second call by overwriting', () => {
    const btn = document.createElement('button');
    withSub(btn, 'a', 'One', 'first');
    const span = withSub(btn, 'b', 'Two', 'second');
    expect(btn.dataset.sub).toBe('second');
    expect(btn.getAttribute('aria-label')).toBe('Two');
    expect(btn.getAttribute('aria-describedby')).toBe('bSub');
    expect(span.textContent).toBe('second');
  });
});
