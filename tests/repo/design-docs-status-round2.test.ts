import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';

// Round 2 of design-doc status drift: Status lines in docs/design must match the *_ENABLED / *_ON flags in source.
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const statusLine = (doc: string): string => doc.split('\n').find((l) => l.startsWith('Status:')) ?? '';

describe('design doc status lines match source flags', () => {
  it('element-gems.md does not call live gems a design to implement (GEMS_ON is true)', () => {
    expect(read('src/core/data/gems.ts')).toMatch(/export const GEMS_ON = true;/);
    const status = statusLine(read('docs/design/element-gems.md'));
    expect(status).toMatch(/live|built|shipped/i);
    expect(status).not.toMatch(/Builders G1 to G5 implement/);
  });

  it('signature-traps.md live count equals the number of true signature-trap flags', () => {
    const src = read('src/core/data/arcade-traps.ts') + read('src/core/data/arcade-minions.ts');
    const live = [...src.matchAll(/export const ([A-Z_]+)_ENABLED = true;/g)].map((m) => m[1] ?? '');
    const sig = live.filter((n) => ['GRAVE_TUSKS', 'BRINE_LEECH', 'ASH_MAW', 'BLOAT_SLIME', 'RIME_URCHIN', 'EMBER_FLUTTER', 'LAVA_CRACK', 'DUST_DEVIL', 'GNARLROOT', 'RESONANCE_CHIME', 'STONE_SHELL', 'MINIONS'].includes(n));
    expect(sig).toHaveLength(12);
    expect(statusLine(read('docs/design/signature-traps.md'))).toMatch(/all twelve are live/);
  });
});
