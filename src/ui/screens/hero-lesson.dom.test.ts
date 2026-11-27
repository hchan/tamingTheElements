// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/menu-index';
import type { CharacterId } from '@core/menu-index';
import { isHeroLessonDone } from '../../game/platform/hero-lesson-done';
import { lessonsFor } from './ability-lessons';
import { heroLessonBlock } from './hero-lesson';
import { heroPanel } from './hero-panel';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
});

const FIARA = CHARACTERS.find((c) => lessonsFor(c.id).some(Boolean))?.id as CharacterId;

describe('heroLessonBlock', () => {
  it('is a closed details with one row per lesson, each with a Try tip', () => {
    const b = heroLessonBlock(FIARA);
    expect(b?.tagName).toBe('DETAILS');
    expect(b?.hasAttribute('open')).toBe(false);
    expect(b?.querySelector('summary')?.textContent).toMatch(/^Learn this hero/);
    const rows = b?.querySelectorAll('.heroLessonRow') ?? [];
    expect(rows.length).toBe(lessonsFor(FIARA).filter(Boolean).length);
    for (const r of rows) expect(r.querySelector('.heroLessonTip')?.textContent).toMatch(/^Try: ./);
  });
  it('the hero panel shows it after the abilities', () => {
    const p = heroPanel();
    document.body.append(p.node);
    p.show(FIARA);
    expect(p.node.querySelector('.heroAbilities + .heroLesson')).not.toBeNull();
  });
  it('shows a Done chip only after the lesson was opened, and keeps it', () => {
    const b = heroLessonBlock(FIARA) as HTMLDetailsElement;
    document.body.append(b);
    const chip = (): HTMLElement | null => b.querySelector('.heroLessonDone');
    expect(chip()?.hidden).toBe(true);
    b.open = true;
    b.dispatchEvent(new Event('toggle'));
    expect(chip()?.hidden).toBe(false);
    expect(isHeroLessonDone(FIARA)).toBe(true);
    const again = heroLessonBlock(FIARA);
    expect(again?.querySelector<HTMLElement>('.heroLessonDone')?.hidden).toBe(false);
  });
  it('never uses retired player words', () => {
    for (const c of CHARACTERS) {
      const t = heroLessonBlock(c.id)?.textContent ?? '';
      expect(t).not.toMatch(/Classic|Arcade|ruleset|Capture/);
    }
  });
});
