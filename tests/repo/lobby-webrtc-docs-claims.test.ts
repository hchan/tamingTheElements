import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { existsInRepo } from './helpers/repo-files';

/** Checkable claims of docs/ONLINE-LIVE-LOBBY-RUNBOOK.md and docs/WEBRTC-PLAN.md match the repo (source-text based). */
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
const RUNBOOK = 'docs/ONLINE-LIVE-LOBBY-RUNBOOK.md';
const PLAN = 'docs/WEBRTC-PLAN.md';

/** Relative `.md` link targets of a doc, anchors stripped. */
function siblingLinks(doc: string): string[] {
  return [...read(doc).matchAll(/\]\(([^)#\s]+\.md)(?:#[^)]*)?\)/g)].map((m) => m[1] ?? '');
}

describe('ONLINE-LIVE-LOBBY-RUNBOOK.md claims', () => {
  const text = read(RUNBOOK);
  it('every `pnpm <script>` it tells the owner to run exists in package.json', () => {
    const named = [...text.matchAll(/`pnpm ([a-z][\w:-]*)/g)].map((m) => m[1] ?? '');
    expect(named.length).toBeGreaterThan(0);
    for (const s of named) expect(scripts[s], `pnpm ${s}`).toBeDefined();
  });
  it('the runner script and constants file it names exist, and GRANT_FRAMES_PER_SEC is the stated 150', () => {
    expect(text).toContain('`tools/live-match-constants.ts`');
    expect(existsSync(resolve(root, 'tools/live-match-constants.ts'))).toBe(true);
    expect(scripts['online:live-match']).toContain('tools/live-match.ts');
    expect(text).toMatch(/at most 150 client-sent frames\/s/);
    expect(read('tools/live-match-constants.ts')).toMatch(/export const GRANT_FRAMES_PER_SEC = 150;/);
  });
  it('the flags it names are known to the runner, and the address comes from the named env variable', () => {
    const runner = read('tools/live-match.ts');
    for (const f of ['--lobby', '--lobby-join', '--trace']) {
      expect(text).toContain(`\`${f}\``);
      expect(runner).toContain(`'${f}'`);
    }
    expect(text).toContain('`TTE_RELAY_URL`');
    expect(runner).toContain('TTE_RELAY_URL');
  });
  it('the OK line it quotes is the line the runner prints, and it asks for 12 runs and 2 frames', () => {
    expect(text).toContain('`lobby-join: OK (2 frames sent)`');
    expect(read('tools/live-match.ts')).toContain("lobby-join: ${r.ok ? 'OK' : 'FAILED'} (${String(r.frames)} frames sent)");
    expect(text).toMatch(/12 runs/);
  });
  it('the ideas folder it sends red results to exists, and sibling links resolve', () => {
    expect(text).toContain('`ideas/brainstorm/`');
    expect(existsSync(resolve(root, 'ideas/brainstorm'))).toBe(true);
    for (const l of siblingLinks(RUNBOOK)) expect(existsSync(resolve(root, dirname(RUNBOOK), l)), l).toBe(true);
  });
});

describe('WEBRTC-PLAN.md claims', () => {
  const text = read(PLAN);
  it('sibling doc links resolve', () => {
    const links = siblingLinks(PLAN);
    expect(links).toEqual(expect.arrayContaining(['ONLINE-PROTOCOL.md', 'NETCODE.md', 'DETERMINISM.md']));
    for (const l of links) expect(existsSync(resolve(root, dirname(PLAN), l)), l).toBe(true);
  });
  it('the files it says were removed are really gone, and the still-live ones exist', () => {
    for (const gone of ['tools/signal-relay', 'src/game/net/peer.ts', 'src/game/net/rtc-channels.ts', 'src/game/app/online-versus.ts', 'tests/e2e/online-versus.spec.ts', 'tests/e2e/webrtc-peer.spec.ts']) {
      expect(existsInRepo(root, gone), gone).toBe(false);
    }
    expect(text).toMatch(/Retired \(2026-11-19/);
    for (const live of ['src/core/net/handshake.ts', 'src/core/net/control.ts', 'src/core/net/session.ts', 'src/testing/net/pacing.test.ts', 'src/game/app/online-pick.ts', 'src/game/app/touch-controls.ts']) {
      expect(existsSync(resolve(root, live)), live).toBe(true);
    }
  });
  it('the Audit table marks every removed file as (removed)', () => {
    const audit = text.slice(text.indexOf('## Audit'), text.indexOf('### Missing'));
    for (const gone of ['peer.ts', 'rtc-channels.ts', 'online-versus.ts', 'online-versus.spec.ts', 'webrtc-peer.spec.ts']) {
      expect(audit, gone).toMatch(new RegExp(`${gone.replace('.', '\\.')}\`? \\(removed\\)`));
    }
  });
  it('pnpm scripts it names exist, except the relay script it says no longer exists', () => {
    for (const s of ['sim:net', 'replay:verify', 'e2e:flake']) {
      expect(text, s).toMatch(new RegExp(`pnpm ${s}(?![\\w:-])|\`${s}\``));
      expect(scripts[s], s).toBeDefined();
    }
    expect(text).toContain('no `relay` package script exists now');
    expect(scripts.relay).toBeUndefined();
  });
  it('the session members, flags and helpers it names exist in source', () => {
    const session = read('src/core/net/session.ts');
    expect(session).toMatch(/\bcheckpoints\(\)/);
    expect(session).toMatch(/\bframeAdvantage\(/);
    expect(session).toMatch(/\bforfeit\(\)/);
    expect(read('src/core/net/session-types.ts')).toMatch(/\brollbackWindow\b/);
    const flags = read('src/game/platform/flags.ts');
    for (const f of ['lockstep', 'netbot']) {
      expect(text, f).toMatch(new RegExp(`\\?ff=${f}(?!\\w)`));
      expect(flags).toContain(`on.has('${f}')`);
    }
    expect(read('src/game/app/arcade-setup.ts')).toMatch(/export function arcadeEnemy\b/);
    expect(text).toMatch(/`src\/core\/net\/session\.ts` `rollbackWindow`/);
  });
});
