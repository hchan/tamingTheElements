// Lobby smoke (lobby-09): host opens a public room, guest lists it, host leaves, guest sees it gone. Transport-agnostic: `LobbyLink` is
// a fake relay connection in tests (src/game/net/ws/fake-lobby-relay.ts) and a real socket in tools/live-match.ts --lobby.
// Nothing here prints an address, a room code or a name; steps carry counts and verdicts only.
import { decodeFrame } from '../src/game/net/ws/wire';
import { ROOM_CODE_RE } from '../src/game/net/relay';
import { LOBBY_POLL_MIN_MS, LOBBY_ROWS_TYPE, decodeLobbyRows, encodeLobbyList, encodeRoomJoin, encodeRoomLeave, encodeRoomOpen, nameBytes, type LobbyRow } from '../src/game/net/ws/lobby-protocol';
import { FAKE_MATCH_START_TYPE, FAKE_ROOM_CREATED_TYPE } from '../src/game/net/ws/fake-lobby-relay';
import { LOBBY_LIST_GAP_MS, LOBBY_SMOKE_FLAGS, LOBBY_SMOKE_FRAMES_PER_RUN, LOBBY_SMOKE_NAME, LOBBY_STEP_MS } from './live-match-constants';

export { LOBBY_SMOKE_FRAMES_PER_RUN };
/** Frames a join run sends: ROOM_OPEN and ROOM_JOIN. */
export const LOBBY_JOIN_FRAMES_PER_RUN = 2;

export interface LobbyLink {
  /** Client to relay. */
  send(frame: Uint8Array): void;
  /** Frames received since the last call, oldest first. */
  take(): Uint8Array[];
}
export interface LobbyRig { sleep(ms: number): Promise<void>; now(): number; step(line: string): void }
export interface LobbySmokeResult { readonly ok: boolean; readonly frames: number; readonly failure?: string }

async function waitFrame(rig: LobbyRig, link: LobbyLink, label: string, want: (b: Uint8Array) => boolean): Promise<Uint8Array | string> {
  const end = rig.now() + LOBBY_STEP_MS;
  for (;;) {
    for (const b of link.take()) {
      if (want(b)) return b;
      const e = decodeFrame(b);
      if (e?.t === 'error') return `${label}: relay ERROR ${String(e.code)}`;
    }
    if (rig.now() >= end) return `${label}: no answer within ${String(LOBBY_STEP_MS)} ms`;
    await rig.sleep(50);
  }
}

/** One run. `host` and `guest` are two connections; the lobby flag being off shows up as a failure line, not a throw. */
export async function runLobbySmoke(rig: LobbyRig, host: LobbyLink, guest: LobbyLink): Promise<LobbySmokeResult> {
  let frames = 0;
  const fail = (failure: string): LobbySmokeResult => { rig.step(`lobby: FAIL ${failure}`); return { ok: false, frames, failure }; };
  const open = encodeRoomOpen({ element: 0, flags: LOBBY_SMOKE_FLAGS, pingHint: 0, name: nameBytes(LOBBY_SMOKE_NAME) });
  const list = encodeLobbyList(LOBBY_SMOKE_FLAGS);
  if (!open || !list) return fail('could not encode');
  host.send(open); frames++;
  const made = await waitFrame(rig, host, 'ROOM_OPEN', (b) => b[0] === FAKE_ROOM_CREATED_TYPE && b.length >= 7);
  if (typeof made === 'string') return fail(made);
  const code = String.fromCharCode(...made.subarray(1, 7));
  if (!ROOM_CODE_RE.test(code)) return fail('ROOM_CREATED code is not a room code');
  rig.step('lobby: room created');
  const seen = async (label: string): Promise<LobbyRow[] | string> => {
    guest.send(list); frames++;
    const r = await waitFrame(rig, guest, label, (b) => b[0] === LOBBY_ROWS_TYPE);
    if (typeof r === 'string') return r;
    return decodeLobbyRows(r) ?? `${label}: LOBBY_ROWS did not decode`;
  };
  const rows = await seen('LOBBY_LIST');
  if (typeof rows === 'string') return fail(rows);
  const mine = rows.find((r) => r.code === code);
  if (!mine) return fail(`room missing from the list (${String(rows.length)} rows)`);
  if (new TextDecoder().decode(mine.name) !== LOBBY_SMOKE_NAME) return fail('listed name differs from the one opened');
  rig.step(`lobby: room listed (${String(rows.length)} rows)`);
  host.send(encodeRoomLeave()); frames++;
  await rig.sleep(LOBBY_LIST_GAP_MS); // the relay answers a LOBBY_LIST sent within 2 s of the last with ERROR 9
  const after = await seen('LOBBY_LIST after leave');
  if (typeof after === 'string') return fail(after);
  if (after.some((r) => r.code === code)) return fail('room still listed after ROOM_LEAVE');
  rig.step('lobby: room gone after leave');
  return { ok: true, frames };
}

/** Repeats `runs` times (the 12-run bar), spacing runs so a fresh run never lands inside the poll limit. Stops at the first failure. */
export async function runLobbyPass(rig: LobbyRig, runs: number, links: () => { host: LobbyLink; guest: LobbyLink }): Promise<number> {
  let passed = 0;
  for (let i = 0; i < runs; i++) {
    const { host, guest } = links();
    const r = await runLobbySmoke(rig, host, guest);
    if (!r.ok) break;
    passed++;
    if (i < runs - 1) await rig.sleep(LOBBY_POLL_MIN_MS);
  }
  rig.step(`lobby: ${String(passed)}/${String(runs)} runs passed`);
  return passed === runs ? 0 : 1;
}

/**
 * Join variant: host opens a room, guest ROOM_JOINs it, both sides get MATCH_START (host slot 0, guest slot 1, same match id).
 * Not wired into the live CLI yet (see the idea's Progress); offline it runs against FakeLobbyRelay with `matchOnJoin`.
 */
export async function runLobbyJoinSmoke(rig: LobbyRig, host: LobbyLink, guest: LobbyLink): Promise<LobbySmokeResult> {
  let frames = 0;
  const fail = (failure: string): LobbySmokeResult => { rig.step(`lobby-join: FAIL ${failure}`); return { ok: false, frames, failure }; };
  const open = encodeRoomOpen({ element: 0, flags: LOBBY_SMOKE_FLAGS, pingHint: 0, name: nameBytes(LOBBY_SMOKE_NAME) });
  if (!open) return fail('could not encode');
  host.send(open); frames++;
  const made = await waitFrame(rig, host, 'ROOM_OPEN', (b) => b[0] === FAKE_ROOM_CREATED_TYPE && b.length >= 7);
  if (typeof made === 'string') return fail(made);
  const code = String.fromCharCode(...made.subarray(1, 7));
  const join = ROOM_CODE_RE.test(code) ? encodeRoomJoin(code) : undefined;
  if (!join) return fail('ROOM_CREATED code is not a room code');
  guest.send(join); frames++;
  const isStart = (b: Uint8Array): boolean => b[0] === FAKE_MATCH_START_TYPE && b.length >= 11;
  const hs = await waitFrame(rig, host, 'MATCH_START host', isStart);
  if (typeof hs === 'string') return fail(hs);
  const gs = await waitFrame(rig, guest, 'MATCH_START guest', isStart);
  if (typeof gs === 'string') return fail(gs);
  if (hs[1] !== gs[1]) return fail('match ids differ');
  if (hs[2] !== 0 || gs[2] !== 1) return fail('slots are not host 0 / guest 1');
  rig.step('lobby-join: both sides got MATCH_START');
  return { ok: true, frames };
}
