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

describe('section()', () => {
  it('starts Audio, Controls and Display open and Advanced collapsed', () => {
    for (const id of ['settingsAudio', 'settingsControls', 'settingsDisplay']) {
      expect(sections.section('Title', id).open).toBe(true);
    }
    expect(sections.section('Advanced', 'settingsAdvanced').open).toBe(false);
  });

  it('an explicit open argument overrides the default', () => {
    expect(sections.section('Advanced', 'settingsAdvanced', true).open).toBe(true);
    expect(sections.section('Audio', 'settingsAudio', false).open).toBe(false);
  });

  it('builds a details element with its id and a summary title', () => {
    const d = sections.section('Audio', 'settingsAudio');
    expect(d.tagName).toBe('DETAILS');
    expect(d.id).toBe('settingsAudio');
    expect(d.querySelector('summary')?.textContent).toBe('Audio');
  });
});
