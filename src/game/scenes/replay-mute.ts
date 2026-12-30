/** A replay has no fighters' keyboard, so its one system shortcut is listened for here: Ctrl-M, as in a fight (key-map.ts). */
export function muteOnCtrlM(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  audio: () => { audio: { handleInputEffect(e: { kind: 'toggleMute' }): void } } | undefined,
): () => void {
  const onKey = (e: Event): void => {
    const k = e as KeyboardEvent;
    if (k.code !== 'KeyM' || !k.ctrlKey || k.altKey || k.metaKey || k.repeat) return;
    audio()?.audio.handleInputEffect({ kind: 'toggleMute' });
  };
  target.addEventListener('keydown', onKey);
  return () => { target.removeEventListener('keydown', onKey); };
}
