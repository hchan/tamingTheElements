import { ErrorCode } from './constants';
import { LOBBY_CAP_BIT, LOBBY_NAME_DETAIL } from './lobby-rules';
import { check, connect, eq, expectBadFrame, join, type Ctx, type Peer } from './conformance-helpers';
import { skip, type ConformanceCase } from './conformance-kit';
import { PROTOCOL_VERSION } from './constants';

// Online lobby (docs/ONLINE-PROTOCOL.md 4b). Every case but `lobby.off` skips unless WELCOME caps bit1 is set, so a relay with the lobby off
// passes the suite; `lobby.off` runs only against a relay that has it off. LOBBY_LIST's 1-per-2-s limit is the host's (4.4), not tested here.

const SPEC = '4b';
const utf8 = (s: string): Uint8Array => Uint8Array.from(s, (ch) => ch.charCodeAt(0));
const open = (name: string, flags = 0): Parameters<Peer['send']>[0] => ({ t: 'roomOpen', element: 1, flags, pingHint: 2, name: utf8(name) });

async function lobbyPeer(c: Ctx, sim = c.env.sim): Promise<Peer> {
  const [p, w] = await join(c, sim);
  if ((w.frame.caps & LOBBY_CAP_BIT) === 0) return skip('relay has the lobby off (WELCOME caps bit1 is 0)');
  return p;
}
// Each case lists under its own random flags value, so rows of other runs against a shared live relay never match and a case looks for its own code.
let flagSeq = 0;
const randomFlags = (c: Ctx): number => 1 + (c.env.hooks.randomInt?.(0xfffe) ?? (flagSeq++ * 7919) % 0xfffe);
async function listed(p: Peer, flags: number): Promise<readonly { code: string; name: Uint8Array }[]> {
  await p.send({ t: 'lobbyList', filter: 0, flags });
  return (await p.take('lobbyRows')).frame.rows;
}
/** Lists until `code` is (or is not) among the rows; a row's removal has no reply to wait on. */
async function codeListed(c: Ctx, p: Peer, flags: number, code: string, want: boolean): Promise<boolean> {
  let has = !want;
  for (let i = 0; i < 50 && has !== want; i++) {
    if (i > 0) await c.env.sleep(10);
    has = (await listed(p, flags)).some((r) => r.code === code);
  }
  return has;
}
const lobbyCase = (id: string, title: string, run: (c: Ctx) => Promise<void>): ConformanceCase => ({
  id: `lobby.${id}`,
  spec: SPEC,
  title,
  async run(adapter, hooks) {
    const env = { hooks, sleep: (ms: number) => (hooks.sleep === undefined ? Promise.resolve() : hooks.sleep(ms)), timeoutMs: hooks.timeoutMs ?? 2000, settleMs: hooks.settleMs ?? 50, sim: hooks.simVersion ?? 1 };
    const c: Ctx = { env, adapter, peers: [] };
    try {
      await run(c);
    } finally {
      for (const p of c.peers) await p.client.close();
    }
  },
});

export const lobbyCases: readonly ConformanceCase[] = [
  lobbyCase('off', 'with the lobby off, frames 0x24 to 0x27 are bad-frame and close the socket', async (c) => {
    const [p, w] = await join(c);
    if ((w.frame.caps & LOBBY_CAP_BIT) !== 0) return skip('relay has the lobby on');
    await p.send({ t: 'lobbyList', filter: 0, flags: 0 });
    await expectBadFrame(p);
    const q = await connect(c);
    await q.send({ t: 'hello', ver: PROTOCOL_VERSION, simVersion: c.env.sim, resumeSession: 0 });
    await q.take('welcome');
    await q.send(open('Room'));
    await expectBadFrame(q);
  }),
  lobbyCase('open-list', 'an open room is listed for the same simVersion and flags only, with its name', async (c) => {
    const flags = randomFlags(c);
    const host = await lobbyPeer(c);
    await host.send(open('Fire duel', flags));
    const code = (await host.take('roomCreated')).frame.code;
    const guest = await lobbyPeer(c);
    const row = (await listed(guest, flags)).find((r) => r.code === code);
    check(row !== undefined, 'own code listed');
    eq(Array.from(row?.name ?? []), Array.from(utf8('Fire duel')), 'name');
    check(!(await listed(guest, flags === 1 ? 2 : flags - 1)).some((r) => r.code === code), 'other flags');
    const other = await lobbyPeer(c, c.env.sim + 1);
    check(!(await listed(other, flags)).some((r) => r.code === code), 'other simVersion');
  }),
  lobbyCase('private-not-listed', 'a room made with ROOM_CREATE is never listed', async (c) => {
    const host = await lobbyPeer(c);
    await host.send({ t: 'roomCreate' });
    const code = (await host.take('roomCreated')).frame.code;
    check(!(await listed(await lobbyPeer(c), 0)).some((r) => r.code === code), 'private code listed');
  }),
  lobbyCase('join', 'a join by a row code starts the match at once and removes the row', async (c) => {
    const flags = randomFlags(c);
    const host = await lobbyPeer(c);
    await host.send(open('Duel', flags));
    const code = (await host.take('roomCreated')).frame.code;
    const guest = await lobbyPeer(c);
    await guest.send({ t: 'roomJoin', code });
    await host.take('roomPeer');
    await host.take('matchStart');
    await guest.take('matchStart');
    check(!(await codeListed(c, await lobbyPeer(c), flags, code, false)), 'row after join');
  }),
  lobbyCase('leave', 'ROOM_LEAVE closes the open room and its row; a connection with no room gets no-room and stays up', async (c) => {
    const flags = randomFlags(c);
    const host = await lobbyPeer(c);
    await host.send(open('Duel', flags));
    const code = (await host.take('roomCreated')).frame.code;
    const guest = await lobbyPeer(c);
    await guest.send({ t: 'roomLeave' });
    await guest.take('error', (e) => e.code === ErrorCode.noRoom);
    await guest.open();
    await host.send({ t: 'roomLeave' });
    check(!(await codeListed(c, guest, flags, code, false)), 'row after leave');
    await guest.send({ t: 'roomJoin', code });
    await guest.take('error', (e) => e.code === ErrorCode.noRoom);
  }),
  lobbyCase('close', 'a host that disconnects takes its row with it', async (c) => {
    const flags = randomFlags(c);
    const host = await lobbyPeer(c);
    await host.send(open('Duel', flags));
    const code = (await host.take('roomCreated')).frame.code;
    const guest = await lobbyPeer(c);
    check(await codeListed(c, guest, flags, code, true), 'row before close');
    await host.client.close();
    check(!(await codeListed(c, guest, flags, code, false)), 'row after close');
  }),
  lobbyCase('busy', 'a second ROOM_OPEN, ROOM_CREATE or ROOM_JOIN while hosting is busy', async (c) => {
    const host = await lobbyPeer(c);
    await host.send(open('One'));
    const code = (await host.take('roomCreated')).frame.code;
    for (const f of [open('Two'), { t: 'roomCreate' as const }, { t: 'roomJoin' as const, code }]) {
      await host.send(f);
      await host.take('error', (e) => e.code === ErrorCode.busy);
    }
    await host.open();
  }),
  lobbyCase('bad-name', 'a blank or non-UTF-8 name is a tagged ERROR 1 detail 0x2600 and the link stays up; a length outside 1 to 16 is bad-frame', async (c) => {
    const host = await lobbyPeer(c);
    for (const name of [utf8('   '), Uint8Array.of(0xff, 0x41), Uint8Array.of(0x41, 0x0a)]) {
      await host.send({ t: 'roomOpen', element: 1, flags: 0, pingHint: 0, name });
      const e = await host.take('error', (x) => x.code === ErrorCode.badFrame);
      check(e.frame.detail === LOBBY_NAME_DETAIL, 'detail 0x2600');
    }
    await host.open();
    await host.raw(Uint8Array.of(0x26, 1, 0, 0, 0, 0)); // nameLen 0
    await expectBadFrame(host);
    const other = await lobbyPeer(c);
    await other.raw(Uint8Array.of(0x26, 1, 0, 0, 0, 17, ...new Array<number>(17).fill(0x41)));
    await expectBadFrame(other);
  }),
  lobbyCase('list-limits', 'a list holds at most 20 rows, newest first', async (c) => {
    const flags = randomFlags(c);
    const codes: string[] = [];
    for (let i = 0; i < 22; i++) {
      const h = await lobbyPeer(c);
      await h.send(open(`Row ${String(i)}`, flags));
      codes.push((await h.take('roomCreated')).frame.code);
      await c.env.hooks.advanceTime?.(1000);
    }
    const rows = await listed(await lobbyPeer(c), flags);
    eq(rows.length, 20, 'row count');
    if (c.env.hooks.advanceTime !== undefined) eq(rows[0]?.code, codes[21], 'newest first');
  }),
];
