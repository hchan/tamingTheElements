// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { computeDamage } from '@core/index';
import { BEATS, ELEMENTS, type Element } from '@core/menu-index';
import { elementDescription, wikiLines, wikiScreen } from './wiki';

afterEach(() => {
  document.body.replaceChildren();
});

const LINE =
  /^(\w+) elementals will do \d+% more damage and take \d+% less damage from (\w+) elementals\. {2}However, they will do \d+% less damage and take \d+% more damage from (\w+) elementals\.$/;

/** The change, in percent, that the sim's damage rule makes to a hit of 100 from `att` on `def`. */
const change = (att: Element, def: Element): number =>
  Math.round(Math.abs(computeDamage({ base: 100, attackerMult: 1, attEl: att, defEl: def, defReductionPct: 0 }) - 100));

describe('elementDescription / wikiLines', () => {
  it('states strength and weakness with the figures the damage rule gives', () => {
    for (const self of ELEMENTS.filter((e) => e !== 'void')) {
      const line = elementDescription(self);
      expect(line).toMatch(LINE);
      const strong = BEATS[self] as Element;
      const weak = ELEMENTS.find((x) => BEATS[x] === self) as Element;
      const said = [...line.matchAll(/(\d+)% (?:more|less)/g)].map((m) => Number(m[1]));
      // Do more, take less, do less, take more.
      expect(said, self).toEqual([change(self, strong), change(strong, self), change(self, weak), change(weak, self)]);
    }
  });

  it('is empty for void and gives every other element exactly one line', () => {
    expect(elementDescription('void')).toBe('');
    expect(wikiLines()).toHaveLength(ELEMENTS.length - 1);
  });

  it('is consistent: whoever X is strong against lists X as its weakness', () => {
    const parsed = wikiLines().map((l) => LINE.exec(l) as RegExpExecArray);
    for (const m of parsed) {
      const [, self, strong, weak] = m;
      const other = parsed.find((p) => p[1] === strong);
      expect(other?.[1], `${String(self)} beats ${String(strong)}`).toBe(strong);
      expect(other?.[3]).toBe(self);
      expect(strong).not.toBe(weak);
    }
  });
});

describe('wikiScreen', () => {
  it('mounts a heading, the element lines, the void note and a Back link; unmount removes it', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const s = wikiScreen();
    s.mount(host);
    expect(host.querySelector('h1')?.textContent).toBe('Wiki');
    const lines = [...host.querySelectorAll('.wikiLine')].map((p) => p.textContent);
    expect(lines.slice(0, -1)).toEqual([...wikiLines()]);
    expect(lines.at(-1)).toBe('Void elementals are neutral against every element.');
    expect(host.querySelector('a')?.getAttribute('href')).toBe('#help'); // Help is where the Wiki is opened from
    const list = host.querySelector('ul.wikiList');
    expect(list?.getAttribute('aria-label')).toBe('Element matchups');
    expect(list?.querySelectorAll(':scope > li')).toHaveLength(wikiLines().length);
    s.unmount();
    expect(host.children).toHaveLength(0);
    s.unmount();
  });
});
