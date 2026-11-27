import { vi } from 'vitest';
import { arcadePickView, type PickValues } from './arcade-versus';
import type { CharacterId } from '@core/index';

export const RACES = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];
export const LEVELS = [
  { value: '1', label: 'Level 1' },
  { value: '2', label: 'Level 2' },
];

export function mount(
  onStart: (v: PickValues) => void = vi.fn(),
  current: Partial<PickValues> = {},
): HTMLElement {
  const page = arcadePickView({
    races: RACES,
    levels: LEVELS,
    current: {
      player: 'sindarosa',
      enemy: 'rokcore',
      level: '2',
      size: '1',
      mode: 'ai',
      partner: 'rokcore',
      partner2: 'lavax',
      enemyPartner: 'rokcore',
      enemyPartner2: 'lavax',
      ...current,
    },
    onStart,
  });
  document.body.append(page);
  return page;
}
export const sel = (id: string): HTMLSelectElement => document.getElementById(id) as HTMLSelectElement;
export const change = (s: HTMLSelectElement, v: string): void => {
  s.value = v;
  s.dispatchEvent(new Event('change', { bubbles: true }));
};
export const key = (code: string): void => {
  document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
};
