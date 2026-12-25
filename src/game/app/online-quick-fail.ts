import { friendlyMessage, type OnlineFailure } from '../net/ws/online-client';
import { failureView, rejectText, type QuickState } from './online-quick-model';

/** What the Online screen does with a failure: the state and words to show, and whether the connection is closed. */
interface FailurePlan {
  readonly state: QuickState;
  readonly text: string;
  readonly closeClient: boolean;
}

/** Whole seconds to show for a rest of `ms` milliseconds: rounded up, never under 1. */
export function restSeconds(ms: number): number {
  return Math.max(1, Math.ceil(ms / 1000));
}

/** The words shown while resting for `ms`. */
export function restText(ms: number): string {
  return friendlyMessage({ kind: 'resting', retryAfterSec: restSeconds(ms) });
}

/** Failure decision. A resting view shows as `failed` here; the rest timer path is separate (`restText`). */
export function failurePlan(f: OnlineFailure): FailurePlan {
  const v = failureView(f);
  const closeClient = v.state === 'update' || f.kind === 'network' || f.kind === 'closed' || f.kind === 'match-lost' || f.kind === 'bad-response' || f.kind === 'not-configured';
  return { state: v.state === 'resting' ? 'failed' : v.state, text: v.text, closeClient };
}

/** The state and words after the relay rejects a match: a version mismatch means update. */
export function rejectState(reason: string | undefined): { readonly state: QuickState; readonly text: string } {
  return { state: reason === 'simVersion' ? 'update' : 'failed', text: rejectText(reason) };
}
