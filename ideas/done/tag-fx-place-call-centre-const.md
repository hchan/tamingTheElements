status: done
sim: no
size: S
added: 2026-12-08

# tag-fx-place-call-centre-const

`placeCall` in src/game/hud/tag-fx.ts defaults `centreX = 640`. Replace with an exported `CENTRE_X = LOGICAL_WIDTH / 2`, also used by `teamX`. Same values; a test pins it to 640.
