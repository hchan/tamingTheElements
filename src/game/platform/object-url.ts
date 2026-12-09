/** Revoking right after click() can cancel the download in some browsers; give it time to start. */
export const REVOKE_DELAY_MS = 10_000;

/** Saves text as a file through a temporary object URL (local only, nothing is uploaded). */
export function downloadText(filename: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
}
