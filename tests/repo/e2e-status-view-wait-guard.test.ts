import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Recurrence guard for the status-ring nightly red (2026-12-20, fix 9fbcd9d77): the status view is a lazy chunk, so
// `arena.statusFx()` is undefined until it mounts. A spec that reads `.rings` must first wait for the mount
// (an expect.poll on `statusFx()` ... `!== undefined`) before its first `arena.step(`.
const DIR = 'tests/e2e';
const READS_RINGS = /statusFx\(\)[^\n]*\.rings/;
const MOUNT_WAIT = /expect\.poll\([^\n]*statusFx\(\)[^\n]*!==\s*undefined/;
const STEP = /arena\.step\(/;
// Siblings that read rings without the wait yet (ratchet: remove an entry once its spec waits; do not add new ones).
const KNOWN_UNGUARDED = new Set(['status-ring-water-slow.spec.ts']);

/** Returns a problem string, or undefined when the spec text waits for the status view before stepping. */
export function missingStatusViewWait(text: string): string | undefined {
  const lines = text.split('\n');
  if (!lines.some((l) => READS_RINGS.test(l))) return undefined;
  const wait = lines.findIndex((l) => MOUNT_WAIT.test(l));
  const step = lines.findIndex((l) => STEP.test(l));
  if (wait < 0) return 'reads status rings but never waits for the lazy status view (statusFx() !== undefined)';
  if (step >= 0 && step < wait) return `steps the arena (line ${String(step + 1)}) before the status view wait (line ${String(wait + 1)})`;
  return undefined;
}

// Pre-fix start() of tests/e2e/status-ring.spec.ts (git show 9fbcd9d77^:...): no mount wait before the first step.
const PRE_FIX = [
  "const rings = (page: Page): Promise<readonly Ring[] | undefined> => page.evaluate<readonly Ring[] | undefined>(`window.__TTE__.arena.statusFx().then((s) => s && s.rings)`);",
  'async function start(page: Page): Promise<readonly [number, number]> {',
  '  await waitForArena(page);',
  "  const card = page.getByRole('button', { name: 'Got it' });",
  '  if (await card.isVisible()) await card.click();',
  '  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);',
  '}',
].join('\n');
const WAIT_LINE = "  await expect.poll(async () => (await page.evaluate<unknown>(`window.__TTE__.arena.statusFx()`)) !== undefined, { timeout: 60_000 }).toBe(true);";

describe('e2e specs wait for the lazy status view before reading rings', () => {
  const specs = readdirSync(DIR).filter((f) => f.endsWith('.spec.ts'));
  const read = (f: string): string => readFileSync(`${DIR}/${f}`, 'utf8');

  it('scans status-ring.spec.ts', () => {
    expect(specs).toContain('status-ring.spec.ts');
    expect(READS_RINGS.test(read('status-ring.spec.ts'))).toBe(true);
  });

  it('fails on the pre-fix status-ring spec text (failing-first)', () => {
    expect(missingStatusViewWait(PRE_FIX)).toMatch(/never waits/);
  });

  it('flags a wait that comes after the first step', () => {
    expect(missingStatusViewWait(`${PRE_FIX}\n${WAIT_LINE}`)).toMatch(/before the status view wait/);
  });

  it('accepts the pre-fix text once the wait precedes the step', () => {
    expect(missingStatusViewWait(PRE_FIX.replace('  await page.evaluate(`window', `${WAIT_LINE}\n  await page.evaluate(\`window`))).toBeUndefined();
  });

  it.each(specs.filter((f) => !KNOWN_UNGUARDED.has(f)))('%s', (f) => {
    expect(missingStatusViewWait(read(f)), f).toBeUndefined();
  });

  it('known-unguarded entries still lack the wait (remove the entry once fixed)', () => {
    for (const f of KNOWN_UNGUARDED) expect(missingStatusViewWait(read(f)), f).toBeDefined();
  });
});
