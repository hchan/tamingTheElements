/** The Arena pause toggle, split out of the scene so it can be tested with fakes. */

interface PauseDriver {
  isPausedFor(who: 'user'): boolean;
  pause(who: 'user'): void;
  resume(who: 'user'): void;
}
interface Releasable {
  releaseAll(): void;
}
interface Dialog {
  open(): void;
  close(): void;
}

export interface PauseToggleInput {
  readonly driver: PauseDriver | undefined;
  readonly ended: boolean;
  /** True for a shared online match, which one side cannot pause. */
  readonly online: boolean;
  readonly keyboard: Releasable | undefined;
  readonly second: Releasable | undefined;
  readonly dialog: Dialog | undefined;
}

export function togglePause(i: PauseToggleInput): void {
  const { driver } = i;
  if (!driver || i.ended || i.online) return;
  if (driver.isPausedFor('user')) driver.resume('user');
  else driver.pause('user');
  // A key held across the dialog must not replay on resume.
  i.keyboard?.releaseAll();
  i.second?.releaseAll();
  if (driver.isPausedFor('user')) i.dialog?.open();
  else i.dialog?.close();
}

/**
 * A live offline fight opens the pause dialog when the window loses focus (a second monitor leaves it visible and running).
 * Nothing to do with no dialog (replay, demo), with it already up, or while the user hold is on (e2e manual stepping), where
 * the toggle would resume instead. The toggle itself ignores an online match and a finished one.
 */
export function pauseOnBlur(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  driver: Pick<PauseDriver, 'isPausedFor'>,
  dialog: { readonly isOpen: boolean } | undefined,
  toggle: () => void,
): () => void {
  if (!dialog) return () => undefined;
  const blur = (): void => {
    if (!dialog.isOpen && !driver.isPausedFor('user')) toggle();
  };
  target.addEventListener('blur', blur);
  return () => { target.removeEventListener('blur', blur); };
}
