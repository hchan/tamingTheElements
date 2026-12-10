import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Owner 2026-11-28: "less is more". Raising this cap needs a stated reason in the commit. */
const MAX_HOOKS = 4; // 4: PreToolUse bare-sleep-loop rejector added 2026-11-30 (pretooluse-reject-bare-sleep-loops)

import { repoRoot as root } from './helpers/repo-root';
const settings = JSON.parse(readFileSync(resolve(root, '.claude/settings.json'), 'utf8')) as {
  hooks?: Record<string, { hooks: { command: string }[] }[]>;
};
const configured = Object.values(settings.hooks ?? {}).flatMap((groups) => groups.flatMap((g) => g.hooks.map((h) => h.command)));

describe('project hooks stay few', () => {
  it(`settings.json wires at most ${String(MAX_HOOKS)} hooks`, () => {
    expect(configured.length).toBeLessThanOrEqual(MAX_HOOKS);
  });
  it('every hook script in .claude/hooks is wired or a helper of a wired one', () => {
    const scripts = readdirSync(resolve(root, '.claude/hooks')).filter((f) => f.endsWith('.sh'));
    for (const s of scripts) expect(configured.some((c) => c.endsWith(s)), `${s} is not wired`).toBe(true);
  });
});
