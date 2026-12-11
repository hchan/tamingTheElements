// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { ARCADE_START_ID, ARCADE_STAGE_HINT_ID, ARCADE_TEAM_HINT_ID } from './arcade-versus';
import { mount, sel } from './arcade-versus-kit';

afterEach(() => {
  document.body.replaceChildren();
});

const FIGHT_HINT_ID = 'arcadeFightHint';
const segmentsOf = (selectId: string): HTMLElement[] => {
  const row = sel(selectId).parentElement as HTMLElement;
  return [...row.querySelectorAll<HTMLElement>('.vsSegment')];
};

describe('arcade versus aria-describedby targets', () => {
  it('every aria-describedby in the screen points at an element inside the screen root', () => {
    const page = mount(undefined, { size: '2', partner: '' });
    const described = [...page.querySelectorAll('[aria-describedby]')];
    expect(described.length).toBeGreaterThan(0);
    for (const node of described) {
      for (const id of (node.getAttribute('aria-describedby') ?? '').split(/\s+/)) {
        const target = document.getElementById(id);
        expect(target, `#${id} (from ${node.tagName}.${node.className})`).not.toBeNull();
        expect(page.contains(target)).toBe(true);
      }
    }
  });

  it('Fight, Team and Arena carry their hint ids; AI level, Handicap and Who plays carry none', () => {
    const page = mount();
    expect(document.getElementById(ARCADE_START_ID)?.getAttribute('aria-describedby')).toBe(FIGHT_HINT_ID);
    for (const [id, hint] of [['arcadeSize', ARCADE_TEAM_HINT_ID], ['arcadeStage', ARCADE_STAGE_HINT_ID]] as const) {
      const segs = segmentsOf(id);
      expect(segs.length, id).toBeGreaterThan(1);
      for (const s of segs) expect(s.getAttribute('aria-describedby'), id).toBe(hint);
    }
    for (const id of ['arcadeLevel', 'arcadeHandicap', 'arcadeMode']) {
      const segs = segmentsOf(id);
      expect(segs.length, id).toBeGreaterThan(1);
      for (const s of segs) expect(s.hasAttribute('aria-describedby'), id).toBe(false);
    }
    expect(page.querySelector(`#${FIGHT_HINT_ID}`)).not.toBeNull();
  });

  it('#arcadeFightHint says what is missing while the team is not ready, and differs once it is ready', () => {
    mount(undefined, { size: '2', partner: '' });
    const hint = (): HTMLElement => document.getElementById(FIGHT_HINT_ID) as HTMLElement;
    const waiting = hint().textContent;
    expect(waiting).not.toBe('');
    expect(document.getElementById(ARCADE_START_ID)?.hasAttribute('disabled')).toBe(true);
    document.body.replaceChildren();
    mount(undefined, { size: '2' });
    expect(document.getElementById(ARCADE_START_ID)?.hasAttribute('disabled')).toBe(false);
    expect(hint().textContent).not.toBe(waiting);
  });
});
