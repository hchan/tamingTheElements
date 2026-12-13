import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// e2e specs assert on player-visible text. When a word changes (Capture -> Snag) a stale assertion goes red at night.
// tests/repo/no-banned-words.test.ts only scans src; this scans the text arguments of e2e assertions and locators.
// Test titles, comments and URLs such as `?mode=arcade` are not checked (many arcade specs say Classic on purpose).
const BANNED = /\b(classic|arcade|rulesets?|capture[ds]?|capturing)\b/i;

// Calls whose first argument is text a player can see. getByRole counts only its `name:` option.
const MARKERS =
  /(?:\.getByText\(|\.toHaveText\(|\.toContainText\(|\.getByLabel\(|\.toContain\(|\bhasText:|\bgetByRole\(\s*(?:'[^']*'|"[^"]*")\s*,\s*\{[^}]*?\bname:)\s*/g;

export interface Hit {
  line: number;
  literal: string;
}

/** Reads a string or regex literal starting at `i`; returns its text (without quotes) or null if none starts there. */
function readLiteral(src: string, i: number): string | null {
  const q = src[i];
  if (q === "'" || q === '"' || q === '`') {
    let j = i + 1;
    while (j < src.length && src[j] !== q) j += src[j] === '\\' ? 2 : 1;
    return src.slice(i + 1, j);
  }
  if (q === '/') {
    let j = i + 1;
    let inClass = false;
    while (j < src.length && src[j] !== '\n') {
      const c = src[j];
      if (c === '\\') j += 2;
      else {
        if (c === '[') inClass = true;
        else if (c === ']') inClass = false;
        else if (c === '/' && !inClass) return src.slice(i + 1, j);
        j++;
      }
    }
  }
  return null;
}

/** True when the statement asserts the text is gone (`.toHaveCount(0)`): a retired label that must stay absent is on purpose. */
function isAbsenceCheck(src: string, at: number): boolean {
  const end = src.indexOf('\n', at);
  return /\.toHaveCount\(0\)/.test(src.slice(at, end < 0 ? src.length : end));
}

/** Banned words in the first literal argument of each text assertion or locator in `src`. */
export function findBannedE2eText(src: string): Hit[] {
  const hits: Hit[] = [];
  for (const m of src.matchAll(MARKERS)) {
    const at = m.index + m[0].length;
    const literal = readLiteral(src, at);
    if (literal !== null && BANNED.test(literal) && !isAbsenceCheck(src, at)) {
      hits.push({ line: src.slice(0, at).split('\n').length, literal });
    }
  }
  return hits;
}

describe('findBannedE2eText (scanner self-check)', () => {
  it('flags stale regex and string assertions', () => {
    expect(findBannedE2eText('await expect(page.getByText(/Captured .+!/)).toBeVisible();')).toHaveLength(1);
    expect(findBannedE2eText("await expect(el).toContainText('Classic mode');")).toHaveLength(1);
    expect(findBannedE2eText("page.locator('li', { hasText: 'Arcade' })")).toHaveLength(1);
    expect(findBannedE2eText("page.getByRole('button', { name: 'Capture' })")).toHaveLength(1);
  });
  it('ignores titles, URLs and allowed words', () => {
    expect(findBannedE2eText("test('Classic: plays a round', async () => {});")).toHaveLength(0);
    expect(findBannedE2eText("await page.goto('/?mode=arcade');")).toHaveLength(0);
    expect(findBannedE2eText("await expect(page.getByText(/Snagged .+!/)).toBeVisible();")).toHaveLength(0);
    expect(findBannedE2eText("page.getByRole('button', { name: 'Versus' })")).toHaveLength(0);
  });
  it('allows a retired label asserted absent', () => {
    expect(findBannedE2eText("await expect(page.getByLabel('Arcade Versus')).toHaveCount(0);")).toHaveLength(0);
  });
  it('reports the 1-based line', () => {
    expect(findBannedE2eText("a;\nb;\nexpect(x).toContain('Classic')")[0]?.line).toBe(3);
  });
});

describe('e2e specs use player words in text assertions', () => {
  const files = execFileSync('git', ['ls-files', 'tests/e2e'], { cwd: root, encoding: 'utf8', timeout: 60_000 })
    .split('\n')
    .filter((f) => /\.ts$/.test(f));

  it('scans some specs', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it('no assertion or locator text contains a banned word', () => {
    const bad: string[] = [];
    for (const f of files) {
      for (const h of findBannedE2eText(readFileSync(resolve(root, f), 'utf8'))) {
        bad.push(`${f}:${String(h.line)}  ${h.literal}`);
      }
    }
    expect(
      bad,
      `Stale player-facing words in e2e assertions. Use the player word (Snag, Versus, World Tour) instead:\n${bad.join('\n')}`,
    ).toEqual([]);
  });
});
