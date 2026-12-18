// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusHeading, installMenuKeys, shouldClickLinkOnSpace } from './keyboard';

afterEach(() => {
  document.body.replaceChildren();
});

const key = (target: EventTarget, init: KeyboardEventInit): KeyboardEvent => {
  const ev = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(ev);
  return ev;
};

describe('installMenuKeys mutation kills', () => {
  it('Escape on the main menu navigates nowhere and is not prevented', () => {
    const nav = vi.fn();
    const off = installMenuKeys(document, () => 'main', nav);
    const ev = key(document.body, { key: 'Escape' });
    expect(nav).not.toHaveBeenCalled();
    expect(ev.defaultPrevented).toBe(false);
    off();
  });

  it('Escape goes back, is prevented, and a repeat is prevented but does not navigate twice', () => {
    const nav = vi.fn();
    const off = installMenuKeys(document, () => 'settings', nav);
    const first = key(document.body, { key: 'Escape' });
    expect(first.defaultPrevented).toBe(true);
    expect(nav).toHaveBeenCalledTimes(1);
    expect(nav).toHaveBeenLastCalledWith('#main');
    const again = key(document.body, { key: 'Escape', repeat: true });
    expect(again.defaultPrevented).toBe(true);
    expect(nav).toHaveBeenCalledTimes(1);
    off();
  });

  it('Escape dispatched on the document itself (no element target) still goes back', () => {
    const nav = vi.fn();
    const off = installMenuKeys(document, () => 'guide', nav);
    key(document, { key: 'Escape' });
    expect(nav).toHaveBeenCalledWith('#help');
    off();
  });

  it('a hidden pause overlay does not block Escape but a visible one does', () => {
    const nav = vi.fn();
    const ov = document.createElement('div');
    ov.id = 'pauseOverlay';
    ov.hidden = true;
    document.body.append(ov);
    const off = installMenuKeys(document, () => 'settings', nav);
    key(document.body, { key: 'Escape' });
    expect(nav).toHaveBeenCalledTimes(1);
    ov.hidden = false;
    const ev = key(document.body, { key: 'Escape' });
    expect(nav).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(false);
    off();
  });

  it('Space on a link with href clicks it once, prevents default, and skips the click on repeat', () => {
    const a = document.createElement('a');
    a.href = '#x';
    document.body.append(a);
    const click = vi.fn((e: Event) => { e.preventDefault(); });
    a.addEventListener('click', click);
    const off = installMenuKeys(document, () => 'main', vi.fn());
    const ev = key(a, { key: ' ' });
    expect(ev.defaultPrevented).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
    const rep = key(a, { key: ' ', repeat: true });
    expect(rep.defaultPrevented).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
    off();
  });

  it('Space and Spacebar both click; an anchor without href is left alone', () => {
    const a = document.createElement('a');
    a.href = '#x';
    const bare = document.createElement('a');
    document.body.append(a, bare);
    const click = vi.fn();
    a.addEventListener('click', click);
    bare.addEventListener('click', click);
    const off = installMenuKeys(document, () => 'main', vi.fn());
    key(a, { key: 'Spacebar' });
    expect(click).toHaveBeenCalledTimes(1);
    const ev = key(bare, { key: ' ' });
    expect(click).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(false);
    off();
  });

  it('a link Space press already handled (defaultPrevented) is not clicked again', () => {
    const a = document.createElement('a');
    a.href = '#x';
    document.body.append(a);
    const click = vi.fn();
    a.addEventListener('click', click);
    const off = installMenuKeys(document, () => 'main', vi.fn());
    a.addEventListener('keydown', (e) => { e.preventDefault(); });
    key(a, { key: ' ' });
    expect(click).not.toHaveBeenCalled();
    off();
  });

  it('the remover stops both Escape and Space handling', () => {
    const nav = vi.fn();
    const a = document.createElement('a');
    a.href = '#x';
    document.body.append(a);
    const click = vi.fn();
    a.addEventListener('click', click);
    const off = installMenuKeys(document, () => 'settings', nav);
    off();
    key(document.body, { key: 'Escape' });
    key(a, { key: ' ' });
    expect(nav).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });

  it.each(['text', 'search', 'email', 'url', 'tel', 'password', 'number'])('Escape inside a %s input does not go back', (type) => {
    const nav = vi.fn();
    const input = document.createElement('input');
    input.type = type;
    document.body.append(input);
    const off = installMenuKeys(document, () => 'settings', nav);
    key(input, { key: 'Escape' });
    expect(nav).not.toHaveBeenCalled();
    off();
  });

  it.each(['checkbox', 'radio', 'range', 'button'])('Escape on a %s input goes back', (type) => {
    const nav = vi.fn();
    const input = document.createElement('input');
    input.type = type;
    document.body.append(input);
    const off = installMenuKeys(document, () => 'settings', nav);
    key(input, { key: 'Escape' });
    expect(nav).toHaveBeenCalledWith('#main');
    off();
  });
});

describe('shouldClickLinkOnSpace mutation kills', () => {
  const base = { key: ' ', defaultPrevented: false, targetTag: 'A', hasHref: true };
  it('accepts both space spellings and rejects other keys', () => {
    expect(shouldClickLinkOnSpace(base)).toBe(true);
    expect(shouldClickLinkOnSpace({ ...base, key: 'Spacebar' })).toBe(true);
    expect(shouldClickLinkOnSpace({ ...base, key: 'Enter' })).toBe(false);
  });
  it('rejects a handled event, a non-link and a link without href', () => {
    expect(shouldClickLinkOnSpace({ ...base, defaultPrevented: true })).toBe(false);
    expect(shouldClickLinkOnSpace({ ...base, targetTag: 'BUTTON' })).toBe(false);
    expect(shouldClickLinkOnSpace({ ...base, hasHref: false })).toBe(false);
  });
});

describe('focusHeading mutation kills', () => {
  it('focuses the first h1 without scrolling and makes it programmatically focusable only', () => {
    const root = document.createElement('div');
    root.innerHTML = '<h1 id="a">a</h1><h1 id="b">b</h1>';
    document.body.append(root);
    const h = root.querySelector<HTMLElement>('#a');
    const spy = vi.spyOn(h as HTMLElement, 'focus');
    focusHeading(root);
    expect(spy).toHaveBeenCalledWith({ preventScroll: true });
    expect(h?.tabIndex).toBe(-1);
    expect(root.querySelector<HTMLElement>('#b')?.hasAttribute('tabindex')).toBe(false);
  });
});
