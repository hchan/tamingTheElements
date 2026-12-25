/** Calls `onChange` when another tab writes or removes `key`. Returns a function that stops watching. */
export function watchStoredKey(key: string, onChange: () => void): () => void {
  const changed = (e: StorageEvent): void => {
    if (e.key === key) onChange();
  };
  window.addEventListener('storage', changed);
  return () => {
    window.removeEventListener('storage', changed);
  };
}
