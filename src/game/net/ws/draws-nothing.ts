/** Characters that draw nothing (marks with no letter, blank Braille included): another player's client can send only these. */
export const DRAWS_NOTHING = /^[\p{White_Space}\p{Default_Ignorable_Code_Point}\p{M}\p{Cc}\u2800]*$/u;
