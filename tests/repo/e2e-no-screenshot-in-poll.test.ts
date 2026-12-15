import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/**
 * On the e2e PC one `page.screenshot` takes about 11 s while rAF stays near 15 ms, so a screenshot inside an
 * `expect.poll` callback or inside a loop that steps the game times out or skews the sampling. Probe in the page
 * (`page.evaluate`, rAF waits) and take one screenshot after the wait.
 */

/** Files that may keep a known number of screenshots in a loop (`count` offenders exactly, so a new one fails), each with a one-line reason. */
const ALLOW: Record<string, { count: number; why: string }> = {
  'tests/e2e/damage-number-shot.spec.ts': { count: 2, why: 'manual=1 stepping: the sim is frozen between steps, so a slow shot cannot skew the sampling' },
  'tests/e2e/move-backward.spec.ts': { count: 1, why: 'SHOT_DIR-only documentation shots after the sampling; no assertion depends on them' },
};

const E2E = join(ROOT, 'tests/e2e');

function specs(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? specs(join(dir, e.name)) : e.name.endsWith('.spec.ts') ? [join(dir, e.name)] : [],
  );
}

// A counted or `while` loop is a sampler, and timing-sensitive when it runs on the render clock (live steps, rAF or wall-time waits); `__TTE__.arena.step(n)` loops are deterministic.
const STEPS_GAME = /stepLive|requestAnimationFrame|waitForTimeout|\bframes?\s*\(/;
const OPEN: Record<string, string> = { '{': '}', '(': ')' };
const CLOSE: Record<string, string> = { '}': '{', ')': '(' };

/** Index of the `}` matching the `{` at `open`, or the end of the text. */
function matchingClose(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return i;
  }
  return src.length;
}

/** Index of the `(` matching the `)` at `close`. */
function matchingOpen(src: string, close: number): number {
  let depth = 0;
  for (let i = close; i >= 0; i--) {
    if (src[i] === ')') depth++;
    else if (src[i] === '(' && --depth === 0) return i;
  }
  return 0;
}

/** Index of the `{` that opens the function whose declaration starts at `from` (after the parameter list, so default objects are skipped). */
function functionBody(src: string, from: number): number {
  const m = /\)\s*(?::[^{=]*)?(?:=>)?\s*\{/.exec(src.slice(from));
  return m ? from + m.index + m[0].length - 1 : -1;
}

/** Returns `line: why` for each `.screenshot(` call in a poll callback or in a game-stepping loop (text scan, not a parser). */
function findOffenders(src: string): string[] {
  const out: string[] = [];
  // The top-level helpers that screenshot: a poll calling one is the same hazard (ghost-bar-shot's ghostPixels).
  const shooters = new Set<string>();
  for (const m of src.matchAll(/\.screenshot\(/g)) {
    const before = src.slice(0, m.index);
    const decls = [...before.matchAll(/^(?:export\s+)?(?:async\s+)?(?:function\s+(\w+)|const\s+(\w+)\s*=\s*async)/gm)];
    const d = decls[decls.length - 1];
    const name = d?.[1] ?? d?.[2];
    const bodyAt = d ? functionBody(src, d.index) : -1;
    if (name && bodyAt >= 0 && matchingClose(src, bodyAt) > (m.index)) shooters.add(name);
  }
  for (const m of src.matchAll(/expect\.poll\(/g)) {
    const at = m.index;
    const callback = src.slice(at, at + 300).split('.to')[0] ?? '';
    if ([...shooters].some((n) => callback.includes(`${n}(`))) out.push(`${String(src.slice(0, at).split("\n").length)}: expect.poll calls a helper that screenshots`);
  }
  for (const m of src.matchAll(/\.screenshot\(/g)) {
    const at = m.index;
    const line = src.slice(0, at).split('\n').length;
    const stack: string[] = [];
    let why = '';
    for (let i = at - 1; i >= 0 && !why; i--) {
      const c = src.charAt(i);
      if (c in CLOSE) stack.push(CLOSE[c] ?? '');
      else if (c in OPEN) {
        if (stack.length && stack[stack.length - 1] === c) {
          stack.pop();
          continue;
        }
        const head = src.slice(0, i).trimEnd();
        if (c === '(' && /expect\.poll$/.test(head)) why = 'inside expect.poll';
        else if (c === '{') {
          let loopStart = -1;
          if (head.endsWith(')')) {
            const po = matchingOpen(head, head.length - 1);
            // `for (const x of list)` enumerates cases (one shot each); counted `for (;;)` and `while` loops are samplers.
            const kw = /\b(for|for await|while)\s*$/.exec(head.slice(0, po));
            if (kw && !/^\(\s*(const|let|var)\s+[^;]*\bof\b/.test(head.slice(po))) loopStart = po;
          } else if (/\bdo$/.test(head)) loopStart = head.length - 2;
          if (loopStart >= 0 && STEPS_GAME.test(src.slice(loopStart, matchingClose(src, i)))) why = 'inside a loop that steps the game';
        }
      }
    }
    if (why) out.push(`${String(line)}: ${why}`);
  }
  return out;
}

/** Offenders of one file: all of them, or for an allowed file only a mismatch with its allowed count. */
function check(rel: string, src: string, allow: Record<string, { count: number; why: string }>): string[] {
  const found = findOffenders(src);
  const entry = allow[rel];
  if (!entry) return found.map((o) => `${rel}:${o}`);
  return found.length === entry.count ? [] : [`${rel}: allowed ${String(entry.count)} offender(s), found ${String(found.length)}: ${found.join('; ')}`];
}

describe('e2e specs keep page.screenshot out of poll loops', () => {
  it('detects the two patterns', () => {
    expect(findOffenders('await expect.poll(async () => { await page.screenshot(); return 1; }).toBe(1);')).toHaveLength(1);
    expect(findOffenders('for (let i=0;i<3;i++) { await page.evaluate(() => __TTE__.arena.stepLive(1)); await page.screenshot(); }')).toHaveLength(1);
    expect(findOffenders('for (const s of list) { await page.screenshot(); }')).toHaveLength(0);
  });

  it('counts offenders in an allowed file', () => {
    const one = 'for (let i=0;i<3;i++) { await page.evaluate(() => __TTE__.arena.stepLive(1)); await page.screenshot(); }';
    const extra = `${one}\nawait expect.poll(async () => { await page.screenshot(); return 1; }).toBe(1);`;
    const allow = { 'a.spec.ts': { count: 1, why: 'known one' } };
    expect(check('a.spec.ts', one, allow)).toEqual([]);
    expect(check('a.spec.ts', extra, allow)).toHaveLength(1);
    expect(check('a.spec.ts', 'await page.screenshot();', allow)).toHaveLength(1);
  });

  it('has no offending screenshot beyond the allow-list', () => {
    const bad: string[] = [];
    for (const f of specs(E2E)) {
      const rel = relative(ROOT, f);
      bad.push(...check(rel, readFileSync(f, 'utf8'), ALLOW));
    }
    expect(
      bad,
      'Fix: move the page.screenshot out of the expect.poll callback or game-stepping loop: probe in the page (page.evaluate, rAF waits) and take ONE screenshot after the wait; or, for manual=1 stepping or SHOT_DIR-only shots, add the file to ALLOW in tests/repo/e2e-no-screenshot-in-poll.test.ts with an exact count and a reason',
    ).toEqual([]);
  });

  it('gives every allow-list entry a reason and a positive count', () => {
    for (const [k, v] of Object.entries(ALLOW)) {
      expect(v.why.length, k).toBeGreaterThan(5);
      expect(v.count, k).toBeGreaterThan(0);
    }
  });
});
