/**
 * Online "Play again with the same opponent" (ideas/done/online-quick-rematch.md): the pure client-side state machine plus
 * `RematchWire`, which binds it to relay frames 0x28/0x29 (docs/ONLINE-PROTOCOL.md 4c). No DOM, no clock of its own (the caller
 * passes `nowMs`). Words: "Play again" only.
 */
import { REMATCH_NO_REMATCH, REMATCH_OFFER_MIN_GAP_MS, decodeRematchNotice, encodeRematchOffer, rematchSupported } from '../net/ws/rematch-protocol';

export type RematchPhase =
  /** Results shown, nothing pressed. */
  | 'idle'
  /** I pressed Play again; waiting for the same opponent to do the same. */
  | 'offered'
  /** The opponent pressed first; my button accepts. */
  | 'peer-offered'
  /** Both agreed; waiting for the service's MATCH_START for the pair. */
  | 'pairing'
  /** The match with the same opponent started. */
  | 'started'
  /** Gave up on the same opponent: the caller re-queues normally. */
  | 'requeue';

export type RequeueReason = 'timeout' | 'peer-left' | 'declined' | 'send-failed' | 'pair-timeout';

export interface RematchTransport {
  /** Tell the service "rematch with my last opponent". Returns false when it cannot be sent (link down). */
  sendOffer(): boolean;
  /** Withdraw my offer (best effort). */
  sendWithdraw(): void;
}

export type RematchInput =
  | { kind: 'again' }
  | { kind: 'peerOffer' }
  | { kind: 'peerLeft' }
  | { kind: 'peerDeclined' }
  | { kind: 'paired' }
  | { kind: 'matchStart' }
  | { kind: 'tick' }
  | { kind: 'leave' };

/** [choice] how long an unanswered offer waits before the normal queue, and how long the service gets to pair after both agreed. */
export const REMATCH_OFFER_TIMEOUT_MS = 15_000;
export const REMATCH_PAIR_TIMEOUT_MS = 5_000;
/**
 * [choice] how long the opponent's offer stands on my screen with no word from the service. Longer than their own timeout, so their
 * withdraw normally arrives first. The service stays silent when they give up after its 60 s rematch window has closed.
 */
export const REMATCH_PEER_OFFER_LAPSE_MS = REMATCH_OFFER_TIMEOUT_MS + 3_000;

export interface RematchState {
  readonly phase: RematchPhase;
  readonly deadlineMs: number | null;
  readonly reason: RequeueReason | null;
  readonly iOffered: boolean;
  readonly peerOffered: boolean;
}

export const REMATCH_START: RematchState = { phase: 'idle', deadlineMs: null, reason: null, iOffered: false, peerOffered: false };

export const REMATCH_TEXT = {
  again: 'Play again',
  waiting: 'Waiting for your opponent to play again...',
  peerOffered: 'Your opponent wants to play again.',
  pairing: 'Starting the next match...',
  requeue: 'Finding a new opponent...',
  peerLeft: 'Your opponent left. Finding a new opponent...',
  /** In front of the queue wait after Play again, so the new search is not read as the same opponent's next match. */
  noRematchNote: 'No rematch this time. ',
  leftNote: 'Your opponent left. ',
} as const;

export function rematchLine(s: RematchState): string {
  switch (s.phase) {
    case 'offered': return REMATCH_TEXT.waiting;
    case 'peer-offered': return REMATCH_TEXT.peerOffered;
    case 'pairing': return REMATCH_TEXT.pairing;
    case 'requeue': return s.reason === 'peer-left' ? REMATCH_TEXT.peerLeft : REMATCH_TEXT.requeue;
    default: return '';
  }
}

/** The words in front of the normal queue's line: why Play again did not bring the same opponent. None when it never could. */
export function requeueNote(reason: RequeueReason | null): string {
  if (reason === null || reason === 'send-failed') return '';
  return reason === 'peer-left' ? REMATCH_TEXT.leftNote : REMATCH_TEXT.noRematchNote;
}

function requeue(reason: RequeueReason): RematchState {
  return { phase: 'requeue', deadlineMs: null, reason, iOffered: false, peerOffered: false };
}

/** Pure step. Effects (send offer/withdraw) are returned, not performed, so the caller owns the transport. */
export function stepRematch(
  s: RematchState, input: RematchInput, nowMs: number,
): { state: RematchState; send: 'offer' | 'withdraw' | null } {
  const stay = { state: s, send: null } as const;
  if (s.phase === 'started' || s.phase === 'requeue') return stay;
  switch (input.kind) {
    case 'again': {
      if (s.iOffered) return stay;
      if (s.peerOffered) return { state: { ...s, phase: 'pairing', iOffered: true, deadlineMs: nowMs + REMATCH_PAIR_TIMEOUT_MS }, send: 'offer' };
      return { state: { ...s, phase: 'offered', iOffered: true, deadlineMs: nowMs + REMATCH_OFFER_TIMEOUT_MS }, send: 'offer' };
    }
    case 'peerOffer': {
      if (s.peerOffered) return stay;
      if (s.iOffered) return { state: { ...s, phase: 'pairing', peerOffered: true, deadlineMs: nowMs + REMATCH_PAIR_TIMEOUT_MS }, send: null };
      return { state: { ...s, phase: 'peer-offered', peerOffered: true, deadlineMs: nowMs + REMATCH_PEER_OFFER_LAPSE_MS }, send: null };
    }
    case 'paired':
      return { state: { ...s, phase: 'pairing', iOffered: true, peerOffered: true, deadlineMs: nowMs + REMATCH_PAIR_TIMEOUT_MS }, send: null };
    case 'matchStart':
      return { state: { ...s, phase: 'started', deadlineMs: null }, send: null };
    case 'peerLeft': return { state: requeue('peer-left'), send: null };
    case 'peerDeclined': return { state: requeue('declined'), send: null };
    case 'leave': return { state: requeue('declined'), send: s.phase === 'offered' ? 'withdraw' : null };
    case 'tick': {
      if (s.deadlineMs === null || nowMs < s.deadlineMs) return stay;
      const reason = s.phase === 'pairing' ? 'pair-timeout' : 'timeout';
      return { state: requeue(reason), send: s.phase === 'offered' ? 'withdraw' : null };
    }
  }
}

/** Thin driver binding the machine to a transport; the screen reads `state` and re-queues when `phase === 'requeue'`. */
export class RematchFlow {
  state: RematchState = REMATCH_START;
  constructor(private readonly net: RematchTransport, private readonly onChange: (s: RematchState) => void) {}

  feed(input: RematchInput, nowMs: number): void {
    const r = stepRematch(this.state, input, nowMs);
    let next = r.state;
    if (r.send === 'offer' && !this.net.sendOffer()) next = requeue('send-failed');
    if (r.send === 'withdraw') this.net.sendWithdraw();
    if (next !== this.state) { this.state = next; this.onChange(next); }
  }
}

/** What the wire needs from the socket: send one binary frame (false when the link is down). */
interface RematchWireSocket { send(frame: Uint8Array): boolean }

/**
 * Binds a RematchFlow to the relay frames (docs/ONLINE-PROTOCOL.md 4c). With the caps bit clear the offer is never sent (the relay
 * would close 4001): `sendOffer` fails, so the flow ends as 'send-failed' and the caller re-queues normally.
 * The caller routes inbound frames: `onFrame` for 0x29, `onError` for ERROR codes, `onMatchStart` for MATCH_START.
 */
export class RematchWire implements RematchTransport {
  readonly flow: RematchFlow;
  private readonly supported: boolean;
  private lastSendMs = Number.NEGATIVE_INFINITY;
  /**
   * `after` (optional) schedules a deferred send. The relay rejects an offer/withdraw less than REMATCH_OFFER_MIN_GAP_MS after the
   * previous one (ERROR 9, offer stays standing), so a withdraw inside that gap is delayed, never dropped: the relay ends in the
   * same state as the UI. Without `after` it is sent at once.
   */
  constructor(private readonly sock: RematchWireSocket, caps: number, onChange: (s: RematchState) => void, private readonly now: () => number,
    private readonly after?: (ms: number, fn: () => void) => unknown) {
    this.supported = rematchSupported(caps);
    this.flow = new RematchFlow(this, onChange);
  }
  /** False when the relay has no rematch: hide the button. */
  get available(): boolean { return this.supported; }
  sendOffer(): boolean {
    if (!this.supported) return false;
    this.lastSendMs = this.now();
    return this.sock.send(encodeRematchOffer(true));
  }
  sendWithdraw(): void {
    if (!this.supported) return;
    const wait = this.lastSendMs + REMATCH_OFFER_MIN_GAP_MS - this.now();
    if (wait > 0 && this.after !== undefined) {
      this.lastSendMs += REMATCH_OFFER_MIN_GAP_MS;
      this.after(wait, () => { this.sock.send(encodeRematchOffer(false)); });
      return;
    }
    this.lastSendMs = this.now();
    this.sock.send(encodeRematchOffer(false));
  }
  again(): void { this.flow.feed({ kind: 'again' }, this.now()); }
  leave(): void { this.flow.feed({ kind: 'leave' }, this.now()); }
  tick(): void { this.flow.feed({ kind: 'tick' }, this.now()); }
  /** A binary frame from the relay; returns true when it was a REMATCH_NOTICE. */
  onFrame(frame: Uint8Array): boolean {
    const n = decodeRematchNotice(frame);
    if (n === undefined) return false;
    this.flow.feed({ kind: n === 'peerOffered' ? 'peerOffer' : n === 'peerWithdrew' ? 'peerDeclined' : 'peerLeft' }, this.now());
    return true;
  }
  /** An untagged ERROR code; 0x000F no-rematch ends the offer. Returns true when handled. */
  onError(code: number): boolean {
    if (code !== REMATCH_NO_REMATCH) return false;
    this.flow.feed({ kind: 'peerDeclined' }, this.now());
    return true;
  }
  /** MATCH_START arrived (the relay starts the rematch itself when both offers stand). */
  onMatchStart(): void { this.flow.feed({ kind: 'matchStart' }, this.now()); }
}
