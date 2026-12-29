import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { existsInRepo } from './helpers/repo-files';
import { repoRoot } from './helpers/repo-root';

const read = (p: string): string => readFileSync(p, 'utf8');
const design = read('docs/MULTIPLAYER-DESIGN.md');
const webrtc = read('docs/WEBRTC-PLAN.md');

describe('multiplayer docs status markers', () => {
  it('WEBRTC-PLAN is marked retired and its removed files stay marked (removed)', () => {
    expect(webrtc).toMatch(/\*\*Retired \(2026-11-19/);
    for (const p of ['src/game/net/peer.ts', 'src/game/net/rtc-channels.ts', 'src/game/app/online-versus.ts', 'tools/signal-relay']) {
      expect(existsInRepo(repoRoot, p), `${p} should be gone`).toBe(false);
    }
    expect(webrtc).toContain('`src/game/net/peer.ts` (removed)');
    expect(webrtc).toContain('`src/game/app/online-versus.ts` (removed)');
  });

  it('WEBRTC-PLAN audit rows marked Done that still point at live code point at existing paths', () => {
    for (const p of ['src/core/net/session.ts', 'src/core/net/handshake.ts', 'src/core/net/control.ts', 'src/testing/net']) {
      expect(existsSync(p), p).toBe(true);
    }
  });

  it('every src/tools/packages path in the MULTIPLAYER-DESIGN code map exists', () => {
    const section = design.slice(design.indexOf('## 20. Where the code is'));
    const paths = [...section.matchAll(/`((?:src|tools|packages)\/[A-Za-z0-9_./-]+)`/g)].map((m) => m[1] as string);
    expect(paths.length).toBeGreaterThan(5);
    for (const p of paths) expect(existsSync(p), p).toBe(true);
  });

  it('open question 11 is marked done and the report senders exist', () => {
    expect(design).toMatch(/\| 11 \| ~~Wiring/);
    expect(existsSync('src/game/net/ws/match-report.ts')).toBe(true);
    const flow = ['online-quick.ts', 'online-quick-flow.ts', 'online-quick-logic.ts', 'online-quick-kit.ts']
      .map((f) => read(`src/game/app/${f}`))
      .join('\n');
    expect(flow).toContain('match-report');
  });

  it('open question 12 (WebRTC retired) matches the tree', () => {
    expect(design).toMatch(/\| 12 \| ~~Retirement of the WebRTC path~~ done/);
    expect(existsSync('src/game/net/peer.ts')).toBe(false);
  });

  it('open question 4 (TCP-shaped netsim) stays open while netsim has no burst mode', () => {
    expect(design).toMatch(/\| 4 \| A TCP-shaped netsim mode/);
    expect(design).not.toMatch(/\| 4 \| ~~/);
    expect(read('src/game/net/netsim.ts')).not.toMatch(/burst|head-of-line/i);
  });
});
