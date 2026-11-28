import { expect } from 'vitest';
import { tabStops } from './tab-wrap';

/** Dispatches Tab (or Shift+Tab) on the document; true when the wrap took it (preventDefault). */
export function pressTab(shiftKey = false): boolean {
  const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
  document.dispatchEvent(ev);
  return ev.defaultPrevented;
}

/** Asserts Tab on the last stop of `root` wraps to the first, Shift+Tab on the first wraps to the last, and a middle stop (when there is one) is left to the browser. */
export function expectTabWraps(root: HTMLElement): void {
  const stops = tabStops(root);
  expect(stops.length).toBeGreaterThan(1);
  const first = stops[0];
  const last = stops[stops.length - 1];
  last?.focus();
  expect(pressTab(false)).toBe(true);
  expect(document.activeElement).toBe(first);
  expect(pressTab(true)).toBe(true);
  expect(document.activeElement).toBe(last);
  if (stops.length > 2) {
    stops[1]?.focus();
    expect(pressTab(false)).toBe(false);
  }
}
