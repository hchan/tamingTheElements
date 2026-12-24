import { describe, expect, it } from 'vitest';
import { getCharacter } from '@core/index';
import { MAGIC_ROWS } from '../../ui/screens/help-controls';
import { arcadeRacesFor } from './arcade-pick';

// Remove is the Element of void characters only (core systems/arcade/elemental.ts), so Help lists it for nobody.
describe('Help lists only spells a pickable hero can cast', () => {
  it('no pickable hero is void, unreleased ones included, and Help has no Remove row', () => {
    const races = arcadeRacesFor('?ff=roster24');
    expect(races.length).toBeGreaterThanOrEqual(arcadeRacesFor('').length);
    for (const id of races) expect(getCharacter(id).element, id).not.toBe('void');
    expect(MAGIC_ROWS.map((r) => r.action)).not.toContain('Remove');
  });
});
