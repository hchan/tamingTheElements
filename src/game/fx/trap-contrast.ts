import { TrapKind } from '@core/index';

/**
 * Contrast of the trap ground decal against the floor (view only, one module). The earth Spike decal is tan on tan sand and
 * read weakly, so every decal gets a dark contact outline under its rim and the earth one a deeper stain and firmer outline.
 * Values only; trap-paint.ts draws them and trap-contrast.test.ts pins them.
 */
export interface TrapContrast {
  /** Alpha of the dark stain ellipse under the decal. */
  readonly stainAlpha: number;
  /** Dark outline hugging the decal rim: stroke width px and alpha. */
  readonly outlineWidth: number;
  readonly outlineAlpha: number;
  /** Outline colour (near black, warm brown). */
  readonly outlineColor: number;
  /** Alpha of the contact shadow ellipse drawn first. */
  readonly shadowAlpha: number;
}

export const TRAP_CONTRAST_DEFAULT: TrapContrast = { stainAlpha: 0.55, outlineWidth: 2, outlineAlpha: 0.5, outlineColor: 0x0a0604, shadowAlpha: 0.34 };
/** Earth (Spike): tan on tan sand, so a deeper stain and a firmer, wider dark outline. */
export const TRAP_CONTRAST_EARTH: TrapContrast = { stainAlpha: 0.82, outlineWidth: 3.5, outlineAlpha: 0.9, outlineColor: 0x0a0604, shadowAlpha: 0.55 };

export function trapContrast(kind: number): TrapContrast {
  return kind === TrapKind.spike ? TRAP_CONTRAST_EARTH : TRAP_CONTRAST_DEFAULT;
}
