import { describe, expect, it } from 'vitest';
import { FakeLobbyRelay, type FakeLobbyConnection } from '../../src/game/net/ws/fake-lobby-relay';
import { LOBBY_PASS_RUNS, GRANT_FRAMES_PER_SEC, LOBBY_LIST_GAP_MS, LOBBY_SMOKE_FRAMES_PER_RUN } from '../../tools/live-match-constants';
import { LOBBY_JOIN_FRAMES_PER_RUN, runLobbyJoinSmoke, runLobbyPass, runLobbySmoke, type LobbyLink, type LobbyRig } from '../../tools/live-lobby-smoke';
import { lobbyModeOf, main, runLobbyMode } from '../../tools/live-match';
import { HELP } from '../../tools/live-match-scenarios';

function world(lobby = true, matchOnJoin = false): { relay: FakeLobbyRelay; rig: LobbyRig; steps: string[]; link: () => { host: LobbyLink; guest: LobbyLink }; sent: { n: number } } {
  let ms = 0;
  const relay = new FakeLobbyRelay({ now: () => ms, lobby, matchOnJoin });
  const steps: string[] = [];
  const sent = { n: 0 };
  const mk = (c: FakeLobbyConnection): LobbyLink => { let i = 0; return { send: (f) => { sent.n++; c.send(f); }, take: () => { const r = c.sent.slice(i); i = c.sent.length; return r; } }; };
  return { relay, steps, sent, rig: { sleep: (d) => { ms += d; return Promise.resolve(); }, now: () => ms, step: (l) => steps.push(l) }, link: () => ({ host: mk(relay.connect()), guest: mk(relay.connect()) }) };
}

describe('lobby smoke against the fake lobby relay', () => {
  it('one run: open, listed, leave, gone, with the budgeted frame count', async () => {
    const w = world();
    const { host, guest } = w.link();
    const r = await runLobbySmoke(w.rig, host, guest);
    expect(r).toEqual({ ok: true, frames: LOBBY_SMOKE_FRAMES_PER_RUN });
    expect(w.sent.n).toBe(LOBBY_SMOKE_FRAMES_PER_RUN);
    expect(w.relay.roomCount).toBe(0);
  });
  it('a 12-run pass leaves no room behind and prints no room code or name', async () => {
    const w = world();
    expect(await runLobbyPass(w.rig, LOBBY_PASS_RUNS, w.link)).toBe(0);
    expect(w.steps.at(-1)).toBe('lobby: 12/12 runs passed');
    expect(w.steps.join('\n')).not.toMatch(/https?:|wss?:|AAAAA|smoke/);
    expect(w.relay.roomCount).toBe(0);
  });
  it('lobby flag off fails with the relay error, not a throw, and stops the pass', async () => {
    const w = world(false);
    expect(await runLobbyPass(w.rig, 3, w.link)).toBe(1);
    expect(w.steps.some((s) => s.includes('relay ERROR'))).toBe(true);
    expect(w.steps.at(-1)).toBe('lobby: 0/3 runs passed');
  });
  it('fails when the relay never answers', async () => {
    const w = world();
    const dead: LobbyLink = { send: () => undefined, take: () => [] };
    expect((await runLobbySmoke(w.rig, dead, dead)).ok).toBe(false);
  });
  it('join run: ROOM_JOIN starts the match for both sides, two frames, no room left', async () => {
    const w = world(true, true);
    const { host, guest } = w.link();
    expect(await runLobbyJoinSmoke(w.rig, host, guest)).toEqual({ ok: true, frames: LOBBY_JOIN_FRAMES_PER_RUN });
    expect(w.sent.n).toBe(LOBBY_JOIN_FRAMES_PER_RUN);
    expect(w.relay.roomCount).toBe(0);
    expect(w.steps.join('\n')).not.toMatch(/AAAAA|smoke/);
  });
  it('join run fails when the relay never starts the match', async () => {
    const w = world(true, false);
    const { host, guest } = w.link();
    const r = await runLobbyJoinSmoke(w.rig, host, guest);
    expect(r.ok).toBe(false);
    expect(r.failure).toContain('MATCH_START host');
  });
  it('stays far under the frame grant and lists the flag in --help', async () => {
    const w = world();
    await runLobbySmoke(w.rig, ...Object.values(w.link()) as [LobbyLink, LobbyLink]);
    expect(LOBBY_SMOKE_FRAMES_PER_RUN / (LOBBY_LIST_GAP_MS / 1000)).toBeLessThan(GRANT_FRAMES_PER_SEC);
    expect(HELP).toContain('--lobby');
  });
  it('--lobby needs the address from env and does not combine with scenarios', async () => {
    const out: string[] = [];
    process.argv = ['node', 'live-match', '--lobby'];
    expect(await main({}, (l) => out.push(l))).toBe(2);
    process.argv = ['node', 'live-match', '--lobby', '--resume'];
    expect(await main({ TTE_RELAY_URL: 'https://relay.example.invalid' }, (l) => out.push(l))).toBe(2);
    expect(out.join('\n')).not.toContain('example.invalid');
  });
  it('--lobby-join parses as its own mode and is listed in --help', () => {
    expect(lobbyModeOf(['--lobby-join'])).toBe('lobby-join');
    expect(lobbyModeOf(['--trace', '--lobby'])).toBe('lobby');
    expect(lobbyModeOf(['--lobby', '--lobby-join'])).toBe('bad');
    expect(lobbyModeOf(['--lobby-join', '--resume'])).toBe('bad');
    expect(lobbyModeOf(['--resume'])).toBeUndefined();
    expect(HELP).toContain('--lobby-join');
  });
  it('--lobby-join needs the address from env and does not combine with other flags', async () => {
    const out: string[] = [];
    process.argv = ['node', 'live-match', '--lobby-join'];
    expect(await main({}, (l) => out.push(l))).toBe(2);
    expect(out.at(-1)).toContain('TTE_RELAY_URL');
    process.argv = ['node', 'live-match', '--lobby-join', '--lobby'];
    expect(await main({ TTE_RELAY_URL: 'https://relay.example.invalid' }, (l) => out.push(l))).toBe(2);
    expect(out.at(-1)).toContain('bad flags');
    expect(out.join('\n')).not.toContain('example.invalid');
  });
  it('runLobbyMode lobby-join runs one join against the fake relay within the frame budget', async () => {
    const w = world(true, true);
    expect(await runLobbyMode('lobby-join', w.rig, w.link)).toBe(0);
    expect(w.sent.n).toBe(LOBBY_JOIN_FRAMES_PER_RUN);
    expect(LOBBY_JOIN_FRAMES_PER_RUN).toBeLessThan(GRANT_FRAMES_PER_SEC);
    const bad = world(true, false);
    expect(await runLobbyMode('lobby-join', bad.rig, bad.link)).toBe(1);
    const pass = world();
    expect(await runLobbyMode('lobby', pass.rig, pass.link)).toBe(0);
    expect(pass.steps.at(-1)).toBe('lobby: 12/12 runs passed');
  });
});
