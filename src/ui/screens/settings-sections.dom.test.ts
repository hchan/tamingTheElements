// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import * as settings from './settings';
import * as sections from './settings-sections';

describe('settings re-exports', () => {
  it('settings.ts re-exports the moved names unchanged', () => {
    expect(settings.applyA11y).toBe(sections.applyA11y);
    expect(settings.applyUiScale).toBe(sections.applyUiScale);
    expect(settings.audioControls).toBe(sections.audioControls);
  });
});
