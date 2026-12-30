import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS } from '../../game/platform/input/bindings';
import { controlSections } from './help-controls';

describe('Help Shortcuts: fullscreen', () => {
  it('says F is for a fight or the Board: no menu listens for it', () => {
    const rows = controlSections(DEFAULT_BINDINGS).find((s) => s.title === 'Shortcuts')?.rows ?? [];
    const row = rows.find((r) => r.action.startsWith('Fullscreen'));
    expect(row?.action).toBe('Fullscreen (in a fight or on the Board)');
  });
});
