import { TUTORIAL_CARD_ID } from '@ui/screens/tutorial-overlay';
import { LOGICAL_HEIGHT } from '../boot/viewport';
import { HUD_AVOID_KEY, hudFrame, type HudRect } from '../hud/arcade-hud';
import { publishAvoidSlot } from '../fx/hazard-view';

/** The slot of HUD_AVOID_KEY the tutorial prompt card publishes to (slot 0 is the terrain badge, slot 1 the hazard chip). */
export const TUTORIAL_AVOID_SLOT = 2;

type Box = { left: number; top: number; width: number; height: number };

/** The prompt card's screen box as a HUD-px rect, for the anchored combo counter to stay clear of it. Pure; undefined when the canvas has no size. */
export function cardAvoidRect(card: Box, canvas: Box): HudRect | undefined {
  if (canvas.width <= 0 || canvas.height <= 0) return undefined;
  const frame = hudFrame(LOGICAL_HEIGHT * (canvas.width / canvas.height));
  const k = frame.w / canvas.width;
  return { x: frame.x + (card.left - canvas.left) * k, y: (card.top - canvas.top) * k, w: card.width * k, h: card.height * k };
}

type Registry = { get(key: string): unknown; set(key: string, v: unknown): unknown };

/** Sets the card's rect in the registry's avoid lists; cleared when the card is hidden, the canvas is missing, or `root` is undefined. */
export function publishCardAvoid(registry: Registry | undefined, root: HTMLElement | undefined, host: HTMLElement | undefined): void {
  if (!registry) return;
  const card = root?.querySelector<HTMLElement>(`#${TUTORIAL_CARD_ID}`);
  const canvas = host?.querySelector('canvas');
  publishAvoidRect(registry, card && !card.hidden && canvas ? cardAvoidRect(card.getBoundingClientRect(), canvas.getBoundingClientRect()) : undefined);
}

/** Sets (or, with undefined, clears) one rect in the registry's tutorial slot. */
export function publishAvoidRect(registry: Registry, rect: HudRect | undefined): void {
  const all = registry.get(HUD_AVOID_KEY) as HudRect[][] | undefined;
  if (all) publishAvoidSlot(all, TUTORIAL_AVOID_SLOT, rect);
  else if (rect) registry.set(HUD_AVOID_KEY, [[], [], [rect]]);
}
