// Shared promise-based delay for tools/ scripts (src/testing keeps its own copy: depcruise keeps src off tools).
export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Synchronous delay (blocks the thread); for sync tools code that cannot await. */
export const blockingSleep = (ms: number): void => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
