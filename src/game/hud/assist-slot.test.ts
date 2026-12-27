import { describe, expect, it } from 'vitest';
import { ASSIST_ENABLED } from '@core/index';
import { assistSlot, type AssistSlotInput } from './assist-slot';

const base: AssistSlotInput = { enabled: true, hero: 'fiara', variant: 0, partner: true, cooldownTicks: 0, onScreen: false };

describe('assistSlot', () => {
  it('follows the live feature switch by default', () => {
    expect(ASSIST_ENABLED).toBe(true);
    expect(assistSlot({ hero: 'fiara', variant: 0, partner: true, cooldownTicks: 0, onScreen: false })?.state).toBe('ready');
  });

  it.each([
    ['flag off', { enabled: false }],
    ['no partner', { partner: false }],
    ['unknown hero', { hero: 'nobody' }],
    ['variant the hero lacks', { variant: 5 }],
  ] as const)('is hidden: %s', (_n, patch) => {
    expect(assistSlot({ ...base, ...patch })).toBeNull();
  });

  it.each([
    ['ready', {}, { label: 'Assist', variant: 'Alpha', state: 'ready', text: '' }],
    ['beta variant', { variant: 1 }, { label: 'Assist', variant: 'Beta', state: 'ready', text: '' }],
    ['gamma variant', { hero: 'curomo', variant: 2 }, { label: 'Assist', variant: 'Gamma', state: 'ready', text: '' }],
    ['cooling, 600 ticks', { cooldownTicks: 600 }, { label: 'Assist', variant: 'Alpha', state: 'cooling', text: '12' }],
    ['cooling rounds up', { cooldownTicks: 51 }, { label: 'Assist', variant: 'Alpha', state: 'cooling', text: '2' }],
    ['cooling, last tick', { cooldownTicks: 1 }, { label: 'Assist', variant: 'Alpha', state: 'cooling', text: '1' }],
    ['on screen wins over cooldown', { onScreen: true, cooldownTicks: 600 }, { label: 'Assist', variant: 'Alpha', state: 'on', text: 'on' }],
  ] as const)('%s', (_n, patch, want) => {
    expect(assistSlot({ ...base, ...patch })).toEqual(want);
  });
});
