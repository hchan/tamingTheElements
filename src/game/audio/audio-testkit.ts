/** Resolves after pending microtasks and zero-delay timers have run. */
export const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
