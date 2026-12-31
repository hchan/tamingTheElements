import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaFolders } from './ideas-folders';

/** Prose claims in CONTRIBUTING.md and ideas/README.md match the repo (source-text based). */
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const WORDS: Record<string, number> = { Two: 2, Three: 3, Four: 4, Five: 5 };

describe('ideas/README.md claims', () => {
  const readme = read('ideas/README.md');
  it('the folder count it states equals the folder bullets it lists and the real folders', () => {
    const said = WORDS[/^(\w+) folders say where an idea stands/m.exec(readme)?.[1] ?? ''];
    const bullets = [...readme.matchAll(/^- `([a-z-]+)\/`:/gm)].map((m) => m[1]);
    expect(said).toBe(bullets.length);
    expect(bullets.sort()).toEqual(ideaFolders(resolve(root, 'ideas')));
  });
  it('its front matter templates carry the required priority line and the epic status', () => {
    const blocks = [...readme.matchAll(/```\n---\n([\s\S]*?)\n---\n```/g)].map((m) => m[1] ?? '');
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    for (const b of blocks) expect(b).toMatch(/^priority: /m);
    expect(blocks[1]).toContain('epic');
  });
});

describe('release handover claims', () => {
  const scripts = (): Record<string, string> => (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

  it('`check` is the fast local CI run, and README and CONTRIBUTING name it as the maintainer default', () => {
    expect(scripts().check).toBe('tsx tools/ci/local-ci.ts --fast');
    expect(read('README.md')).toContain('corepack pnpm check ');
    for (const f of ['README.md', 'CONTRIBUTING.md']) {
      expect(read(f), f).toMatch(/maintainer's default check/);
      expect(read(f), f).toMatch(/automation's gate/);
    }
  });
  it('README says the live site has Online', () => {
    expect(read('README.md')).not.toContain('Online play needs a build with a relay address');
    expect(read('README.md')).toContain('The live site has Online while its hosted relay runs');
  });
  it('README does not say assets:build copies sounds', () => {
    expect(read('README.md')).not.toContain('images and sounds from the restored legacy tree');
    expect(read('README.md')).toContain('sounds come from `tools/assets/sound-gen/`');
  });
  it('CONTRIBUTING.md claims no size budgets', () => {
    expect(read('CONTRIBUTING.md')).not.toContain('bundle-size budgets');
    expect(read('CONTRIBUTING.md')).toContain('no byte budgets');
  });
  it('docs/README.md does not call the shipped ruleset planned', () => {
    expect(read('docs/README.md')).not.toContain('planned opt-in');
  });
  it('docs/DEPLOYMENT.md states the long-gate enforce value the status file has', () => {
    const { enforce } = JSON.parse(read('tools/ci/long-gate-status.json')) as { enforce: boolean };
    expect(read('docs/DEPLOYMENT.md')).toContain(`\`enforce: ${String(enforce)}\``);
  });
  it('CLAUDE.md does not call Phaser Filters unused while the frost rim uses them', () => {
    expect(read('src/game/fx/frost-rim.ts')).toContain('enableFilters');
    expect(read('CLAUDE.md')).not.toMatch(/unused so far:[^(.]*Filters/);
  });
});

describe('CONTRIBUTING.md claims', () => {
  it('the check chain runs the dom Vitest project, which `pnpm test` does not include', () => {
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
    expect(scripts.test).not.toContain('--project dom');
    expect(read('CONTRIBUTING.md')).toContain('vitest run --project dom');
  });
});
