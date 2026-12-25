/** Who reads the gamepad instead of the menus (the Board, a button capture). While a claim is open, pad menu navigation stands down. */
let claims = 0;

/** Takes the pad; returns the release (safe to call twice). */
export function claimPad(): () => void {
  claims += 1;
  let open = true;
  return () => {
    if (open) claims -= 1;
    open = false;
  };
}

export const padClaimed = (): boolean => claims > 0;
