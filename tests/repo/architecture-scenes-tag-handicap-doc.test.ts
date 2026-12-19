import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/ARCHITECTURE.md', 'utf8');
const read = (p: string): string => readFileSync(p, 'utf8');

describe('ARCHITECTURE.md scenes, tag view and Arcade launch claims match the code', () => {
  it('lists every scene the Phaser config registers', () => {
    const cfg = read('src/game/boot/phaser-config.ts');
    const names = /scene: \[([^\]]+)\]/.exec(cfg)?.[1]?.split(',').map((s) => s.trim()) ?? [];
    expect(names).toEqual(['Boot', 'Preload', 'Arena', 'Hud', 'Cinematic', 'Board']);
    const at = doc.indexOf('Phaser scenes in `src/game/scenes/`');
    const line = doc.slice(at, doc.indexOf('\n\n', at));
    for (const n of names) expect(line, n).toContain(`\`${n}\``);
  });

  it('states the Hud Text cap the tag view documents', () => {
    const m = /up to (\w+) Hud Texts/.exec(read('src/game/hud/tag-view.ts'));
    expect(m).not.toBeNull();
    expect(doc).toContain(`One Hud Graphics and ${m?.[1] ?? '?'} Texts at most`);
  });

  it('says the Arcade launch difficulty is a handicap pick, 1 by default', () => {
    expect(read('src/game/app/arcade-setup.ts')).toContain('difficulty: HANDICAP_DIFFICULTY[');
    expect(doc).toContain('`difficulty: 1` unless a Versus handicap is picked');
  });
});
