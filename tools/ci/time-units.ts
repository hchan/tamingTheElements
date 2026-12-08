/** Shared time constants for tools/ci scripts (milliseconds per minute, hour and day). */
export const MIN_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;
/** Zero-pads a non-negative integer to two digits (clock and date stamps). */
export const pad2 = (n: number): string => String(n).padStart(2, '0');
