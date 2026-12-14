/**
 * Pure console-message filter behind `collectErrors` (no Playwright import, so a repo unit test can load it).
 * Chromium logs `Failed to load resource: net::ERR_NETWORK_CHANGED` when the host's network changes mid-request
 * (an environmental blip, seen in nightly full run raw-20261213-151921-full-9932fa). Only that exact class is
 * ignored; every other failed-resource error (404, ERR_CONNECTION_REFUSED, ...) still fails the spec.
 */
const NETWORK_CHANGED = /^Failed to load resource: net::ERR_NETWORK_CHANGED\b/;

export function isIgnoredConsoleError(text: string): boolean {
  return NETWORK_CHANGED.test(text.trim());
}

export function isCollectedConsoleMessage(type: string, text: string): boolean {
  if (isIgnoredConsoleError(text)) return false;
  return type === 'error' || /has no frame|missing frame/i.test(text);
}
