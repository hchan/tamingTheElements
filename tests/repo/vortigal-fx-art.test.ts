import { describe, expect, it } from 'vitest';
import { HEROES, verify } from '../../tools/assets/integrate-roster24-fx-art';

import { sha256File as sha } from './helpers/sha256-file';

describe('Vortigal talonRake cast sprite (tools/assets/integrate-roster24-fx-art.ts)', () => {
  it('the committed approval and source verify, and the shipped fx file is the approved one', () => {
    const h = HEROES.vortigal;
    expect(Object.keys(h?.fx ?? {}).sort()).toEqual(['talonRake']);
    if (!h) return;
    expect(verify('vortigal')).toEqual(['talonRake']);
    for (const [name, pin] of Object.entries(h.fx)) {
      expect(sha(`public/assets/img/${pin.dst ?? `fx/${name}.png`}`), name).toBe(pin.sha256);
      expect(sha(`${h.provenance}/${pin.src}`), name).toBe(pin.sha256);
    }
  });
});
