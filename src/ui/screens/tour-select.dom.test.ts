// @vitest-environment happy-dom
import type { CharacterId } from '@core/index';
import { describe, expect, it } from 'vitest';
import { allowDisabledFileLoads } from './splash-backdrop-testkit';
import { LOC } from './tour-testkit';
import { enhanceStage, TS_FACE_CLASS, TS_ROSTER_CLASS } from './tour-select';
import { tourCardView, tourPickView } from './tour';
import { TOUR_PINS_ID, mapLayout, tourMapView } from './tour-map';

// happy-dom cannot load stylesheets; treat the disabled load as a success so it stays quiet.
allowDisabledFileLoads();


const card = (): HTMLElement =>
  tourCardView({
    id: 'tourStage',
    heading: 'Stage 2 of 9',
    extra: tourMapView(mapLayout(LOC, 1, false), false),
    lines: [],
    facts: [
      { key: 'location', label: 'Location', value: 'Earth' },
      { key: 'opponent', label: 'Opponent', value: 'Lavax, Pax' },
      { key: 'difficulty', label: 'Difficulty', value: 'Normal' },
      { key: 'continues', label: 'Continues', value: '2 of 3' },
    ],
    actions: [{ id: 'tourFight', label: 'Fight', onClick: () => undefined }],
  });

describe('enhanceStage', () => {
  const c = card();
  enhanceStage(
    c,
    { location: 'earth', aiLevel: 'normal', opponents: ['lavax', 'pax'] as CharacterId[] },
    2,
    3,
    (id) => id,
    ['fiara', 'pax'] as CharacterId[],
  );

  it('keeps every word of the plain card and loads the stylesheet once', () => {
    expect(c.classList.contains('tsGrim')).toBe(true);
    for (const w of [
      'Location: Earth',
      'Opponent: Lavax, Pax',
      'Difficulty: Normal',
      'Continues: 2 of 3',
      'Fight',
      'Stage 2  Earth',
    ])
      expect(c.textContent).toContain(w);
    expect(c.querySelector(`#${TOUR_PINS_ID} li[data-state="current"]`)?.getAttribute('aria-label')).toBe(
      'Stage 2: Earth, Next',
    );
    enhanceStage(card(), { location: 'fire', aiLevel: 'easy', opponents: [] }, 3, 3, (id) => id);
    expect(document.querySelectorAll('#tourSelectCss')).toHaveLength(1);
  });
  it('puts the panel before the map, with the four fact rows inside it', () => {
    const panel = c.querySelector('.tsPanel');
    expect(panel?.nextElementSibling?.id).toBe('tourMap');
    expect(panel?.querySelectorAll('p.tourFact')).toHaveLength(4);
    expect(c.textContent).not.toMatch(/Press Fight/);
    expect(panel?.querySelector('[data-fact="difficulty"] .tsLevel')).not.toBeNull();
    expect(panel?.querySelector('[data-fact="continues"] .tsLives')).not.toBeNull();
    expect(panel?.getAttribute('data-element')).toBe('earth');
  });
  it('hides the portraits and icons from assistive tech and shows 3 + 3 pips', () => {
    expect(c.querySelector(`.${TS_ROSTER_CLASS}`)?.getAttribute('aria-hidden')).toBe('true');
    expect(c.querySelectorAll(`.${TS_ROSTER_CLASS} .${TS_FACE_CLASS}`)).toHaveLength(2);
    for (const f of Array.from(
      c.querySelectorAll<HTMLElement>(`.${TS_ROSTER_CLASS} .${TS_FACE_CLASS}`),
    ))
      expect(f.style.backgroundImage).toContain('Large.png');
    expect(c.querySelectorAll('.tsLevel i.on')).toHaveLength(2);
    expect(c.querySelectorAll('.tsLives i')).toHaveLength(3);
    expect(c.querySelectorAll('.tsLives i.on')).toHaveLength(2);
    expect(c.querySelectorAll('.tsPips[aria-hidden="true"]')).toHaveLength(2);
  });
  it('keeps one focusable aria-current stage tile', () => {
    expect(c.querySelectorAll(`#${TOUR_PINS_ID} li[tabindex="0"][aria-current="step"]`)).toHaveLength(1);
  });
});

describe('enhanceStage portrait consistency (idea-b66)', () => {
  it('uses the painted portrait for every foe and team face, never the baked strip', () => {
    const c = card();
    enhanceStage(c, { location: 'air', aiLevel: 'normal', opponents: ['wispera', 'echo', 'sindarosa'] as CharacterId[] }, 2, 3, (id) => id, ['fiara'] as CharacterId[]);
    const faces = Array.from(c.querySelectorAll<HTMLElement>(`.${TS_FACE_CLASS}`));
    expect(faces).toHaveLength(4);
    for (const f of faces) {
      expect(f.classList.contains('tsPainted')).toBe(true);
      expect(f.style.backgroundImage).toMatch(/Large\.png/);
    }
  });
});

describe('enhanceStage face backdrop (qa-r47-tour-card-portrait-art)', () => {
  it('layers the painted portrait over the face element\'s painted tour tile', () => {
    const c = card();
    enhanceStage(c, { location: 'air', aiLevel: 'normal', opponents: ['wispera', 'fiara'] as CharacterId[] }, 2, 3, (id) => id, ['fiara'] as CharacterId[]);
    for (const f of Array.from(c.querySelectorAll<HTMLElement>(`.${TS_FACE_CLASS}`))) {
      const el = f.dataset['element'] ?? '';
      expect(f.style.backgroundImage).toMatch(new RegExp(`Large\\.png.*assets/img/tour/${el}\\.webp`));
    }
  });
});

describe('enhanceStage for the Void boss (qa-r28)', () => {
  it('shows the painted portrait on the void plate, not the flat pixel strip', () => {
    const c = card();
    enhanceStage(
      c,
      { location: 'void', aiLevel: 'hard', opponents: ['eternal-void'] as CharacterId[] },
      0,
      3,
      (id) => id,
    );
    const face = c.querySelector<HTMLElement>(`.${TS_ROSTER_CLASS} .${TS_FACE_CLASS}`);
    expect(face?.classList.contains('tsVoid')).toBe(true);
    expect(face?.style.backgroundImage).toContain('eternalVoidLarge.png');
  });
});

describe('tourPickView with too few heroes to field a team', () => {
  const pick = (races: CharacterId[]): HTMLElement =>
    tourPickView({ races, current: ['', '', ''], onStart: () => undefined });
  const start = (v: HTMLElement): HTMLButtonElement => v.querySelector<HTMLButtonElement>('#tourStart') as HTMLButtonElement;
  const reason = (v: HTMLElement): string => {
    const id = start(v).getAttribute('aria-describedby') ?? '';
    return v.querySelector(`#${id}`)?.textContent ?? '';
  };

  it('with no heroes unlocked keeps Start disabled and says why', () => {
    const v = pick([]);
    expect(start(v).disabled).toBe(true);
    expect(reason(v)).toBe('Pick 3 heroes');
    expect(v.querySelector<HTMLElement>('#tourHint')?.hidden).toBe(false);
  });
  it('with two heroes unlocked keeps Start disabled and never calls onStart', () => {
    let started = 0;
    const v = tourPickView({ races: ['fiara', 'pax'] as CharacterId[], current: ['fiara', 'pax', ''], onStart: () => { started++; } });
    expect(start(v).disabled).toBe(true);
    expect(reason(v)).toBe('Pick 1 more hero');
    v.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(started).toBe(0);
  });
});
