import { pad2 } from './time-units';

/** Local calendar date (YYYY-MM-DD) of an instant; idea files stamp the owner's day, never UTC (`toISOString().slice(0, 10)` is UTC). */
export function localDate(d: Date = new Date()): string {
  return `${String(d.getFullYear())}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
