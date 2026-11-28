---
status: done
added: 2026-11-19
---
# Tour stage 1 foe Wispera reads as a small orb (r127)

`.scratch/r127/53-tour-fight.png`: Sindarosa is a large dragon, Wispera a roughly 100 px glowing orb with thin tendrils and a faint dark halo. Against a Street Fighter style roster, a foe at a fraction of the hero's size and with no limbs reads weak and gives no pose to react to on hits. Check Wispera's baked scale against the other heroes and consider a larger sprite or a stronger silhouette; the Tour stage 1 opener is the first fight a new player sees.

Progress 2026-11-19: not fixed in the UI pass. Wispera is drawn at the arcade scale of its sim box (src/core, off limits in that pass); a bigger or limbed sprite needs a box/art change. Screenshot .scratch/r127fix/wisp-echo.png shows Wispera about 100 px against a 150 px Sindarosa.

triaged: 2026-11-21 real, large: needs src/core box or art change (see its progress note).

Progress 2026-11-26: view-only partial fix: DISPLAY_SCALE wispera 1.3 (src/game/views/display-scale.ts), orb about 130 px against Sindarosa 150 px. A limbed silhouette or new baked art is still open (art session).

Shipped 2026-11-28 (idea-b58): DISPLAY_SCALE wispera 1.3 -> 1.5 (orb about 150 px, level with Sindarosa); limbed silhouette still needs art.

Checked 2026-11-27 (idea-b9): display scale is already the only presentation lever (DISPLAY_SCALE wispera 1.3, zephra 1.15, others 1; src/game/views/display-scale.ts). Going past 1.3 only inflates the glow and halo of a limbless orb, and the sim box stays fixed, so hits would visibly miss the sprite.

Blocked: art. A limbed silhouette or a new baked Wispera sheet is needed; no further presentation-only tweak is worthwhile.
