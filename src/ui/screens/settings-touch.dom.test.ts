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

  it('puts each radio in one named radiogroup and gives it a label-derived name', () => {
    const form = formFor({ size: 'auto', side: 'right', haptics: true });
    const groups = [...form.querySelectorAll('[role=radiogroup]')];
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual(['Button size', 'Button side']);
    const radios = [...form.querySelectorAll<HTMLInputElement>('input[type=radio]')];
    expect(radios).toHaveLength(5);
    for (const radio of radios) {
      const label = radio.closest('label');
      expect(label?.textContent.trim()).toMatch(/^(Size|Side): \S/);
      expect(label?.contains(radio)).toBe(true);
      const owners = groups.filter((g) => g.contains(radio));
      expect(owners).toHaveLength(1);
      const expected = radio.name === 'touchSize' ? 'Button size' : 'Button side';
      expect(owners[0]?.getAttribute('aria-label')).toBe(expected);
    }
    expect(groups.map((g) => g.querySelectorAll('input[type=radio]').length)).toEqual([3, 2]);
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
