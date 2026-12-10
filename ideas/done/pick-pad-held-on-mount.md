---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Pick screen: pad buttons already down at mount fire on frame 1

`makePadPoll` in src/ui/screens/pick-input.ts starts with an empty `held` map, so a pad button carried over from the previous screen (A, B, Y, Start) picks, cancels or starts a fight on the first poll. Fix: seed `held` from `navigator.getGamepads()` when the input is created. Test in src/ui/screens/pick-input.dom.test.ts.
