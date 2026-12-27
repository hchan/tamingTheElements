import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@core/index';
import { repoRoot as root } from './helpers/repo-root';

describe('vs-montage.css', () => {
  it('is imported by the wire module and styles every step class', () => {
    const wire = readFileSync(join(root, 'src/game/app/vs-montage-wire.ts'), 'utf8');
    expect(wire).toContain("import '@ui/styles/vs-montage.css'");
    const css = readFileSync(join(root, 'src/ui/styles/vs-montage.css'), 'utf8');
    for (const k of ['backdrop', 'reveal', 'intro']) expect(css).toContain(`montage-step-${k}`);
    for (const a of ['data-montage-element', 'data-montage-side']) expect(css).toContain(a);
    // Motion is stopped by the shared `html[data-reduce-motion]` rule (css-reduced-motion.test.ts), which follows the saved choice.
    expect(css).toContain('animation: montageFade');
  });
});

describe('Versus montage card art', () => {
  it('every hero has the full-body painting the card shows', () => {
    for (const { sprite } of CHARACTERS) expect(existsSync(join(root, `public/assets/img/map/${sprite}Large.png`)), sprite).toBe(true);
  });
});
