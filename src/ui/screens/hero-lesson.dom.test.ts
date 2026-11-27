// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/menu-index';
import type { CharacterId } from '@core/menu-index';
import { lessonsFor } from './ability-lessons';
import { heroLessonBlock } from './hero-lesson';
import { heroPanel } from './hero-panel';

afterEach(() => {
  document.body.replaceChildren();
});

const FIARA = CHARACTERS.find((c) => lessonsFor(c.id).some(Boolean))?.id as CharacterId;

describe('heroLessonBlock', () => {
  it('is a closed details with one row per lesson, each with a Try tip', () => {
    const b = heroLessonBlock(FIARA);
    expect(b?.tagName).toBe('DETAILS');
    expect(b?.hasAttribute('open')).toBe(false);
    expect(b?.querySelector('summary')?.textContent).toBe('Learn this hero');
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
  it('never uses retired player words', () => {
    for (const c of CHARACTERS) {
      const t = heroLessonBlock(c.id)?.textContent ?? '';
      expect(t).not.toMatch(/Classic|Arcade|ruleset|Capture/);
    }
  });
});
