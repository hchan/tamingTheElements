---
status: done
added: 2026-12-11
done: 2026-12-12
sim: no
size: S
priority: medium
---

# Counterplay lines in the signature trap Guide text

Scope (UI only, no src/core edit): `SIGNATURE_TRAP_COUNTERPLAY` in src/ui/screens/signature-traps.ts; `signatureTrapVariants` appends the hero's sentence to `effect`, so the Guide and hero-info show it. Test: src/ui/screens/signature-traps.test.ts.

Sentences: curomo "Dash, Cleanse or any hit breaks the latch; Guard blocks it." sindarosa "Cleanse frees the root." lavax "Guard stops the pool drip." ishimi "Cleanse clears the slow." pax "Guard cuts the hit to chip damage." echo "Leave the ring before the second chime or Guard it."

Dropped (not backed by sim code or a sim test, or already in the effect line): fire evaporates the leech (effect-neutral, kept out; only the sim comment backs it), water douses Maw, water or ice hardens the Lava Crack, Dash through Slime/Maw/Lava/Tusks (no sim rule), burning the Slime sac early, Maw arm tell, Tusks soil-heave tell. Echo's "Fire burns it" already in the effect line.
