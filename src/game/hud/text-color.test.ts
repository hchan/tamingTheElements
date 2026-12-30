import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { setTextColor } from './text-color';

const text = () => {
  const setColor = vi.fn<(c: string) => void>();
  return { t: { setColor } as unknown as Phaser.GameObjects.Text, setColor };
};

describe('setTextColor', () => {
  it('writes each change, back and forth, and nothing for the same colour again', () => {
    const { t, setColor } = text();
    for (const c of ['#111111', '#111111', '#222222', '#222222', '#111111']) setTextColor(t, c);
    expect(setColor.mock.calls.map(([c]) => c)).toEqual(['#111111', '#222222', '#111111']);
  });

  it('remembers per text, so a new text (a rematch) gets its colour', () => {
    const a = text();
    const b = text();
    setTextColor(a.t, '#111111');
    setTextColor(b.t, '#111111');
    expect(b.setColor).toHaveBeenCalledTimes(1);
  });

  it('returns the text either way, for chaining', () => {
    const { t } = text();
    expect(setTextColor(t, '#111111')).toBe(t);
    expect(setTextColor(t, '#111111')).toBe(t);
  });
});
