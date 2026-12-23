import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Guard (repo-tests-main-checkout-env-leak-1223): tools/ci code that builds a `.claude/worktrees` path must take an injectable
 * override (`x ?? join(...)`) or derive it from an explicit repo/root argument (allowlist below). pc-gate-status.ts once derived it
 * from `join(d.dir, '..', '..', ...)`, so a test with a scratch dir silently read the REAL worktrees in the main checkout and the PC.
 */
const CI = join(__dirname, '..', '..', 'tools', 'ci');

/** file:substring of the line -> reason. Keep small. */
const ALLOW: Record<string, string> = {
  'builder-gate-collect.ts:b.slice': 'path built from the injected `repo` argument',
  'pool-launch.ts:join(root,': 'path built from the explicit `root` argument',
  'redmain-fix-parts.ts:d.repo': 'path built from the injected `d.repo` dep',
};

/** Pure: code lines that join/resolve a worktrees directory without a `??` override. */
function leakyLines(src: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  src.split('\n').forEach((text, i) => {
    const t = text.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
    if (!/join\(|resolve\(/.test(t)) return;
    if (!/['"`]\.claude\/worktrees|'\.claude',\s*'worktrees'/.test(t)) return;
    if (t.includes('??')) return;
    out.push({ line: i + 1, text: t });
  });
  return out;
}

describe('tools/ci worktrees dir is injectable', () => {
  it('flags the pre-fix pc-gate-status pattern and accepts the override form', () => {
    const bad = "for (const l of worktreeCheckLines(join(d.dir, '..', '..', '.claude', 'worktrees'), x)) {}";
    expect(leakyLines(bad)).toHaveLength(1);
    expect(leakyLines("const w = d.worktreesDir ?? join(d.dir, '..', '..', '.claude', 'worktrees');")).toHaveLength(0);
  });

  it('every tools/ci call site resolving .claude/worktrees has an override or an allowlist reason', () => {
    const bad: string[] = [];
    for (const f of readdirSync(CI).filter((n) => n.endsWith('.ts'))) {
      for (const h of leakyLines(readFileSync(join(CI, f), 'utf8'))) {
        const allowed = Object.keys(ALLOW).some((k) => k.startsWith(`${f}:`) && h.text.includes(k.slice(f.length + 1)));
        if (!allowed) bad.push(`tools/ci/${f}:${String(h.line)}:${h.text}`);
      }
    }
    expect(bad, 'inject the worktrees dir (dep with ?? default) or allowlist with a reason').toEqual([]);
  });
});
