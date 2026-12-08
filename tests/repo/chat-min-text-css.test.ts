import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
const css = readFileSync(resolve(root, 'src/ui/styles/online-chat.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Smallest px a font-size value can resolve to (rem = 16 px; max() takes the largest arg, min() the smallest). */
function minPx(value: string): number {
  const toPx = (v: string): number => (v.endsWith('rem') ? parseFloat(v) * 16 : parseFloat(v));
  const mx = /^max\((.+)\)$/.exec(value.trim());
  if (mx) return Math.max(...(mx[1] ?? '').split(',').map((p) => toPx(p.trim())));
  return toPx(value.trim());
}

function fontSize(selector: string): string {
  const esc = selector.replace('.', '\\.');
  const m = new RegExp(`${esc}\\s*(?:\\{|\\{[^}]*?)font-size:\\s*([^;]+);`).exec(css);
  expect(m, selector).not.toBeNull();
  return m?.[1] ?? '';
}

describe('online chat badge and counter text stays at least 14 px on desktop', () => {
  it('unread badge', () => {
    expect(minPx(fontSize('.chat-unread'))).toBeGreaterThanOrEqual(14);
  });
  it('character counter', () => {
    expect(minPx(fontSize('.chat-count'))).toBeGreaterThanOrEqual(14);
  });
  it('note line', () => {
    expect(minPx(fontSize('.chat-note'))).toBeGreaterThanOrEqual(14);
  });
});
