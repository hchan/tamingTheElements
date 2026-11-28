import { ErrorCode, REMATCH_CAP_BIT } from './constants';
import { check, eq, expectBadFrame, join, matched, type Ctx, type Peer } from './conformance-helpers';
import { skip, type ConformanceCase } from './conformance-kit';

// Rematch with the last opponent (docs/ONLINE-PROTOCOL.md 4c). Every case but `rematch.off` skips unless WELCOME caps bit2 is set, so a relay
// with rematch off passes the suite; `rematch.off` runs only against a relay that has it off. REMATCH_OFFER's 1-per-second limit is the
// host's, not tested here; the 60 s window needs a clock the hooks control and is covered by the unit tests.

const SPEC = '4c';
const offer = (v: number): Parameters<Peer['send']>[0] => ({ t: 'rematchOffer', offer: v });

/** Two peers matched through the queue whose match ended by two agreed results, or a skip when the relay has rematch off. */
async function endedPair(c: Ctx): Promise<[Peer, Peer, number]> {
  const [, w] = await join(c);
  if ((w.frame.caps & REMATCH_CAP_BIT) === 0) return skip('relay has rematch off (WELCOME caps bit2 is 0)');
  const [a, b, ma] = await matched(c);
  const id = ma.frame.matchId;
  await a.send({ t: 'result', seq: 1, matchId: id, winner: 0, reason: 0, ticks: 100, finalHash: 5 });
  await b.send({ t: 'result', seq: 1, matchId: id, winner: 0, reason: 0, ticks: 100, finalHash: 5 });
  await a.take('resultAck');
  await b.take('resultAck');
  return [a, b, id];
}
const rematchCase = (id: string, title: string, run: (c: Ctx) => Promise<void>): ConformanceCase => ({
  id: `rematch.${id}`,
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

export const rematchCases: readonly ConformanceCase[] = [
  rematchCase('off', 'with rematch off, frame 0x28 is bad-frame and closes the socket', async (c) => {
    const [p, w] = await join(c);
    if ((w.frame.caps & REMATCH_CAP_BIT) !== 0) return skip('relay has rematch on');
    await p.send(offer(1));
    await expectBadFrame(p);
  }),
  rematchCase('never-played', 'an offer from a connection with no ended match is no-rematch and the link stays up', async (c) => {
    const [p, w] = await join(c);
    if ((w.frame.caps & REMATCH_CAP_BIT) === 0) return skip('relay has rematch off (WELCOME caps bit2 is 0)');
    await p.send(offer(1));
    await p.take('error', (e) => e.code === ErrorCode.noRematch);
    await p.open();
  }),
  rematchCase('bad-value', 'an offer value other than 0 or 1 is bad-frame', async (c) => {
    const [p, w] = await join(c);
    if ((w.frame.caps & REMATCH_CAP_BIT) === 0) return skip('relay has rematch off (WELCOME caps bit2 is 0)');
    await p.raw(Uint8Array.of(0x28, 2));
    await expectBadFrame(p);
  }),
  rematchCase('both-offer', 'two offers start a new match for the same pair, slot 0 to whoever offered first', async (c) => {
    const [a, b, id] = await endedPair(c);
    await b.send(offer(1));
    eq((await a.take('rematchNotice')).frame.event, 0, 'peer offered');
    await a.send(offer(1));
    const sa = await a.take('matchStart');
    const sb = await b.take('matchStart');
    eq([sb.frame.slot, sa.frame.slot], [0, 1], 'first offerer gets slot 0');
    eq(sa.frame.seed, sb.frame.seed, 'same seed');
    check(sa.frame.matchId !== id && sa.frame.matchId === sb.frame.matchId, 'both get the same new match id');
  }),
  rematchCase('withdraw', 'a withdraw tells the peer, and a repeated offer is idempotent', async (c) => {
    const [a, b] = await endedPair(c);
    await a.send(offer(1));
    await a.send(offer(1));
    await b.take('rematchNotice', (n) => n.event === 0);
    eq(await b.drain('rematchNotice'), 0, 'no second notice for a repeated offer');
    await a.send(offer(0));
    await b.take('rematchNotice', (n) => n.event === 1);
  }),
  rematchCase('peer-closed', 'a close of one side sends the other notice 2 and the next offer is no-rematch', async (c) => {
    const [a, b] = await endedPair(c);
    await a.client.close();
    await b.take('rematchNotice', (n) => n.event === 2);
    await b.send(offer(1));
    await b.take('error', (e) => e.code === ErrorCode.noRematch);
    await b.open();
  }),
  rematchCase('queue-leaves', 'QUEUE_JOIN leaves the pair: notice 2 to the other side', async (c) => {
    const [a, b] = await endedPair(c);
    await a.send({ t: 'queueJoin', mode: 0 });
    await a.take('queueState');
    await b.take('rematchNotice', (n) => n.event === 2);
    await b.send(offer(1));
    await b.take('error', (e) => e.code === ErrorCode.noRematch);
  }),
  rematchCase('lobby-list-keeps', 'LOBBY_LIST does not break the pair', async (c) => {
    const [a, b] = await endedPair(c);
    await a.send({ t: 'lobbyList', filter: 0, flags: 0 });
    await a.send(offer(1));
    await b.take('rematchNotice', (n) => n.event === 0);
  }),
];
