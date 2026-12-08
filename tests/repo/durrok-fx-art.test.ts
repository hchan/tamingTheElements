import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEROES, verify } from '../../tools/assets/integrate-roster24-fx-art';

const sha = (p: string): string => createHash('sha256').update(readFileSync(p)).digest('hex');

describe('Durrok bristleStomp and tuskGore cast sprites (tools/assets/integrate-roster24-fx-art.ts)', () => {
  it('the committed approval and source verify, and the shipped fx file is the approved one', () => {
    const h = HEROES.durrok;
    expect(Object.keys(h?.fx ?? {}).sort()).toEqual(['bristleStomp', 'tuskGore']);
    if (!h) return;
    expect(verify('durrok')).toEqual(['bristleStomp', 'tuskGore']);
    for (const [name, pin] of Object.entries(h.fx)) {
      expect(sha(`public/assets/img/${pin.dst ?? `fx/${name}.png`}`), name).toBe(pin.sha256);
      expect(sha(`${h.provenance}/${pin.src}`), name).toBe(pin.sha256);
    }
  });
});
