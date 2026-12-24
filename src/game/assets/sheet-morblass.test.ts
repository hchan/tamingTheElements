import { describe, expect, it } from 'vitest';
import { createFrameResolver, generatedSheets } from './sheet-frames';

// Moved from tests/e2e/sprite-sheets.spec.ts "Morblass is drawn from its rigged atlas": facing SE (dir8 7) the idle row is the
// morblass sheet's own idle/SE frame 0..3, upright and unmirrored. The other spec assertions map to existing tests: see the idea outcome.
describe('shipped Morblass sheet', () => {
  const res = createFrameResolver(generatedSheets);

  it('draws idle facing SE from its own idle/SE row of sheet:morblass', () => {
    for (let i = 0; i < 4; i++) {
      const r = res.resolveFrame('morblass', 'idle', 7, i * 250);
      expect(r).toMatchObject({ source: 'own', texture: 'sheet:morblass', flipX: false });
      expect((r as { frame: string }).frame).toMatch(/^idle\/SE#[0-3]$/);
    }
  });

  it('is a sheeted sprite whose atlas url is under img/sheets', () => {
    expect(res.hasSheet('morblass')).toBe(true);
    expect(res.sheetUrl('morblass')).toBe('img/sheets/morblass.png');
  });
});
