// Shared promise-based delay for tools/ scripts (src/testing keeps its own copy: depcruise keeps src off tools).
export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
