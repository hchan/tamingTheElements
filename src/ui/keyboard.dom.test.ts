// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installMenuKeys } from './keyboard';

afterEach(() => {
  document.body.replaceChildren();
});

function escapeOn(attr: string | null): ReturnType<typeof vi.fn> {
  const el = document.createElement('div');
  if (attr !== null) el.setAttribute('contenteditable', attr);
  document.body.append(el);
  const navigate = vi.fn();
  const off = installMenuKeys(document, () => 'settings', navigate);
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  off();
  return navigate;
}

describe('installMenuKeys Escape in contenteditable', () => {
  it.each(['', 'true', 'plaintext-only'])('does not navigate in contenteditable="%s"', (v) => {
    expect(escapeOn(v)).not.toHaveBeenCalled();
  });
  it('navigates in contenteditable="false"', () => {
    expect(escapeOn('false')).toHaveBeenCalledTimes(1);
  });
  it('navigates in a plain div', () => {
    expect(escapeOn(null)).toHaveBeenCalledTimes(1);
  });
});
