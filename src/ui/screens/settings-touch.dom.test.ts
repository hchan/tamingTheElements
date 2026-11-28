// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasTouchScreen, readTouchForm, touchGroup } from './settings-touch';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

function formFor(layout: Parameters<typeof touchGroup>[0]): HTMLFormElement {
  const form = document.createElement('form');
  form.append(touchGroup(layout));
  document.body.append(form);
  return form;
}

describe('touchGroup / readTouchForm', () => {
  it('renders the current layout as checked radios and checkbox', () => {
    const form = formFor({ size: 'compact', side: 'left', haptics: false });
    expect(form.querySelector<HTMLInputElement>('input[name=touchSize]:checked')?.value).toBe('compact');
    expect(form.querySelector<HTMLInputElement>('input[name=touchSide]:checked')?.value).toBe('left');
    expect(form.querySelector<HTMLInputElement>('input[name=touchHaptics]')?.checked).toBe(false);
  });

  it('round-trips a layout through the form', () => {
    const layout = { size: 'large', side: 'left', haptics: true } as const;
    expect(readTouchForm(formFor(layout))).toEqual(layout);
  });

  it('reads defaults from an empty form', () => {
    expect(readTouchForm(document.createElement('form'))).toEqual({ size: 'auto', side: 'right', haptics: false });
  });
});

describe('hasTouchScreen', () => {
  it('follows the any-pointer: coarse media query', () => {
    vi.stubGlobal('matchMedia', undefined);
    const fake = (matches: boolean) => vi.fn(() => ({ matches }));
    window.matchMedia = fake(false) as unknown as typeof window.matchMedia;
    expect(hasTouchScreen()).toBe(false);
    window.matchMedia = fake(true) as unknown as typeof window.matchMedia;
    expect(hasTouchScreen()).toBe(true);
  });

  it('is touch-capable when matchMedia is missing', () => {
    const w = window as { matchMedia?: unknown };
    const saved = w.matchMedia;
    try {
      w.matchMedia = undefined;
      expect(hasTouchScreen()).toBe(true);
    } finally {
      w.matchMedia = saved;
    }
  });

  it('counts a throwing matchMedia as touch-capable', () => {
    window.matchMedia = () => {
      throw new Error('boom');
    };
    expect(hasTouchScreen()).toBe(true);
  });
});
