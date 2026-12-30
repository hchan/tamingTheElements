// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { LOC } from './tour-testkit';
import { TOUR_PINS_ID, elementGlyph, mapLayout, mapSummary, tourMapView } from './tour-map';


describe('tourMapView', () => {
  const pins = mapLayout(LOC, 3, false);
  const view = tourMapView(pins, false);

  it('draws one pin group per stage and a text list of the same length', () => {
    expect(view.id).toBe('tourMap');
    expect(view.querySelectorAll('svg g[data-pin]')).toHaveLength(9);
    expect(view.querySelectorAll(`#${TOUR_PINS_ID} li`)).toHaveLength(9);
  });
  it('gives the picture an accessible name equal to the summary', () => {
    const svg = view.querySelector('svg');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toBe(mapSummary(pins));
  });
  it('makes only the current pin focusable and aria-current', () => {
    const items = [...view.querySelectorAll<HTMLElement>(`#${TOUR_PINS_ID} li`)];
    const focusable = items.filter((li) => li.tabIndex === 0);
    expect(focusable).toHaveLength(1);
    expect(focusable[0]?.dataset['state']).toBe('current');
    expect(focusable[0]?.getAttribute('aria-current')).toBe('step');
    expect(view.querySelectorAll('[aria-current]')).toHaveLength(1);
  });
  it('states cleared and locked in words, not only by dimming', () => {
    const labels = [...view.querySelectorAll('svg g[data-pin] text')].map((t) => t.textContent);
    expect(labels.filter((t) => t.includes('(Cleared)'))).toHaveLength(3);
    expect(labels.filter((t) => t.includes('(Locked)'))).toHaveLength(5);
  });
  it('keeps the dashed path from showing through any label: opaque text with a painted-under outline', () => {
    const groups = [...view.querySelectorAll('svg g[data-pin]')];
    for (const g of groups) {
      const t = g.querySelector('text');
      expect(t?.getAttribute('paint-order')).toBe('stroke');
      expect(Number(t?.getAttribute('stroke-width'))).toBeGreaterThanOrEqual(4);
      expect(t?.getAttribute('stroke')).toMatch(/^#/);
      // A translucent group would make the outline see-through too.
      expect(g.getAttribute('opacity')).toBeNull();
    }
    // Locked stays dim: a faded shape and a greyer label.
    const locked = view.querySelector('svg g[data-state="locked"]');
    expect(locked?.querySelector('polygon, circle')?.getAttribute('opacity')).toBe('0.4');
    expect(locked?.querySelector('text')?.getAttribute('fill')).not.toBe('#fff');
  });
  it('keeps the comma phrase as the accessible name, not visible text', () => {
    const li = view.querySelector(`#${TOUR_PINS_ID} li[data-pin="1"]`);
    expect(li?.getAttribute('aria-label')).toBe('Stage 1: Fire, Cleared');
    expect(li?.textContent).toBe('Stage 1  Fire');
    expect(li?.getAttribute('title')).toBe('Stage 1: Fire, Cleared');
    for (const l of view.querySelectorAll(`#${TOUR_PINS_ID} li`)) expect(l.textContent).not.toMatch(/[,:]/);
  });
  it('animates the current ring only when motion is allowed', () => {
    expect(view.querySelectorAll('animate')).toHaveLength(1);
    expect(tourMapView(pins, true).querySelectorAll('animate')).toHaveLength(0);
  });
});

describe('elementGlyph', () => {
  it('is decorative and sized as asked', () => {
    const g = elementGlyph('fire', 32);
    expect(g.getAttribute('aria-hidden')).toBe('true');
    expect(g.getAttribute('width')).toBe('32');
    expect(g.querySelector('polygon')).not.toBeNull();
  });
  it('falls back to a circle for water and unknown elements', () => {
    expect(elementGlyph('water').querySelector('circle')).not.toBeNull();
    expect(elementGlyph('nonsense').querySelector('circle')).not.toBeNull();
  });
});

describe('tourMapView regions', () => {
  const view = tourMapView(mapLayout(LOC, 4, false), true);
  const regions = [...view.querySelectorAll<HTMLElement>('#tourRegions li')];
  it('lists the five element regions in visit order with the boss last', () => {
    expect(regions.map((r) => r.dataset['region'])).toEqual(['fire', 'earth', 'water', 'air', 'void']);
    expect(regions[4]?.textContent).toContain('(Boss)');
  });
  it('states each status in words and keeps one keyboard stop', () => {
    expect(regions.map((r) => r.dataset['status'])).toEqual(['current', 'partial', 'partial', 'partial', 'locked']);
    expect(regions[0]?.textContent).toBe('Fire: 1 of 2 cleared, Next');
    expect(regions[4]?.textContent).toBe('Void (Boss): 0 of 1 cleared, Locked');
    expect(regions.filter((r) => r.tabIndex === 0)).toHaveLength(1);
    expect(view.querySelectorAll('[aria-current]')).toHaveLength(1);
  });
  it('says how far the boss is', () => {
    expect(view.querySelector('.tsPathToBoss')?.textContent).toBe('4 stages to the boss.');
  });
  it('shows a finished tour as cleared', () => {
    const won = tourMapView(mapLayout(['fire', 'void'], 2, true), true);
    expect(won.querySelector('.tsPathToBoss')?.textContent).toBe('The Void is beaten. Tour complete.');
    expect(won.querySelectorAll('#tourRegions li')).toHaveLength(2);
    expect([...won.querySelectorAll<HTMLElement>('#tourRegions li')].every((r) => r.dataset['status'] === 'cleared')).toBe(true);
  });
});

describe('tourMapView with nothing to show', () => {
  it('summarises an empty pin list as zero of zero, without a next stage', () => {
    expect(mapSummary([])).toBe('World Tour map: 0 of 0 stages cleared.');
    expect(mapSummary([])).not.toMatch(/next|NaN|undefined/);
  });
  it('builds without throwing: no pins, no focus stop, still an accessible picture', () => {
    const view = tourMapView([], false);
    expect(view.querySelectorAll('svg g[data-pin]')).toHaveLength(0);
    expect(view.querySelectorAll(`#${TOUR_PINS_ID} li`)).toHaveLength(0);
    expect(view.querySelectorAll('[tabindex], [aria-current]')).toHaveLength(0);
    expect(view.querySelector('svg')?.getAttribute('aria-label')).toBe('World Tour map: 0 of 0 stages cleared.');
    expect(view.querySelector('svg')?.getAttribute('role')).toBe('img');
  });
  it('gives mapLayout of no locations an empty list', () => {
    expect(mapLayout([], 0, false)).toEqual([]);
    expect(mapLayout([], 0, true)).toEqual([]);
  });
});
