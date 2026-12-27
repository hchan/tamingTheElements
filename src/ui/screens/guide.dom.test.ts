// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { guideContent } from './guide';
import { statusWordCards } from './guide-data';
import { HELP_LINKS } from './help';

afterEach(() => {
  document.body.replaceChildren();
});

describe('guide screen (DOM)', () => {
  it('shows the wheel, ability cards and weather cards and links back to Help', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const s = guideContent();
    s.mount(root);
    expect(root.querySelector('h1')?.textContent).toBe('Guide');
    expect(root.querySelectorAll('svg.guideWheel g.guideArrow')).toHaveLength(4);
    expect(root.querySelectorAll('svg.guideWheel g.guideNode')).toHaveLength(4);
    expect(root.querySelectorAll('.guideCommon')).toHaveLength(11); // nine actions plus Delayed Hyper (live since SIM_VERSION 174) and Assist (183)
    expect(root.querySelectorAll('.guideElemental')).toHaveLength(4);
    expect(root.querySelectorAll('.guideWeather')).toHaveLength(5);
    // Moved from tests/e2e/guide.spec.ts (pyramid slice 2): section heading and the damage multiplier text.
    expect([...root.querySelectorAll('h2')].map((h) => h.textContent)).toContain('Element wheel');
    expect(root.querySelector('g.guideArrow')?.textContent).toContain('x1.25');
    expect(root.querySelectorAll('.guideStatus')).toHaveLength(statusWordCards().length);
    expect([...root.querySelectorAll('h2')].map((h) => h.textContent)).toContain('Status words');
    expect(root.querySelector('a.guideBack')?.getAttribute('href')).toBe('#help');
    expect(root.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
    s.unmount();
    expect(root.children).toHaveLength(0);
  });

  it('does not claim every fighter has every common move (Charge is melee, Snag some heroes, Tag teams)', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const s = guideContent();
    s.mount(root);
    expect(root.textContent).not.toMatch(/every fighter has these/i);
    expect(root.textContent).toContain('Some are only for some heroes or for team fights.');
    s.unmount();
  });

  it('lists what each element plants on the Trap card, in element order, then the live signature traps', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const s = guideContent();
    s.mount(root);
    const rows = [...root.querySelectorAll('[data-id="trap"] .guideVariant')];
    expect(rows.map((r) => r.querySelector('strong')?.textContent)).toEqual(['Fire Bomb', 'Puddle', 'Spike', 'Gust', 'Grave Tusks', 'Brine Leech', 'Ashen Maw', 'Lava Crack', 'Bloat Slime', 'Rime Urchin', 'Resonance Chime', 'Dust Devil', 'Ember Flutter', 'Stone Shell', 'Gnarlroot', 'Mote Swarm']);
    expect(rows.map((r) => (r as HTMLElement).dataset.element)).toEqual(['fire', 'water', 'earth', 'air', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
    expect((rows[4] as HTMLElement | undefined)?.dataset.hero).toBe('pax'); // live since SIM_VERSION 161
    expect((rows[5] as HTMLElement | undefined)?.dataset.hero).toBe('curomo'); // live since SIM_VERSION 165
    expect((rows[6] as HTMLElement | undefined)?.dataset.hero).toBe('sindarosa'); // live since SIM_VERSION 162
    expect((rows[7] as HTMLElement | undefined)?.dataset.hero).toBe('lavax'); // live since SIM_VERSION 167
    expect((rows[8] as HTMLElement | undefined)?.dataset.hero).toBe('ishimi'); // live since SIM_VERSION 158
    expect((rows[9] as HTMLElement | undefined)?.dataset.hero).toBe('morblass'); // live since SIM_VERSION 163
    expect((rows[10] as HTMLElement | undefined)?.dataset.hero).toBe('echo'); // live since SIM_VERSION 176
    expect((rows[11] as HTMLElement | undefined)?.dataset.hero).toBe('cyclonius'); // live since SIM_VERSION 169
    expect((rows[12] as HTMLElement | undefined)?.dataset.hero).toBe('fiara'); // live since SIM_VERSION 156
    expect((rows[13] as HTMLElement | undefined)?.dataset.hero).toBe('rokcore'); // live since SIM_VERSION 177
    expect(rows[1]?.textContent).toContain('slows a foe');
    s.unmount();
  });

  it('focuses the h1 on mount (tabindex -1) and drops focus on unmount', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const s = guideContent();
    s.mount(root);
    const h1 = root.querySelector('h1');
    expect(h1?.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(h1);
    s.unmount();
    expect(document.activeElement).toBe(document.body);
  });

  it('is linked from Help', () => {
    expect(HELP_LINKS.some((l) => l.route === 'guide' && l.label === 'Guide')).toBe(true);
  });
});
