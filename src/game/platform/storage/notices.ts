/** Tiny channel for user-visible storage notices (recovered save, another tab saved, upgrade blocked). */
type NoticeListener = (message: string, withdrawn?: boolean) => void;

const listeners = new Set<NoticeListener>();
/** Notices raised before anyone listens are kept so a banner mounted later still shows them. */
const pending: string[] = [];

/** One throwing listener must not starve the others or the pending replay. */
function deliver(l: NoticeListener, message: string, withdrawn?: boolean): void {
  try {
    if (withdrawn) l(message, true);
    else l(message);
  } catch (e) {
    console.error('notice listener threw', e);
  }
}

export function notify(message: string): void {
  if (listeners.size === 0) {
    if (!pending.includes(message)) pending.push(message);
    return;
  }
  for (const l of [...listeners]) deliver(l, message);
}

/** Takes back a notice that is no longer true, whether it is showing or still waiting for a listener. */
export function withdraw(message: string): void {
  const at = pending.indexOf(message);
  if (at >= 0) pending.splice(at, 1);
  for (const l of [...listeners]) deliver(l, message, true);
}

export function onNotice(listener: NoticeListener): () => void {
  listeners.add(listener);
  for (const m of pending.splice(0)) deliver(listener, m);
  return () => {
    listeners.delete(listener);
  };
}

/** Test helper. */
export function resetNotices(): void {
  listeners.clear();
  pending.length = 0;
}
