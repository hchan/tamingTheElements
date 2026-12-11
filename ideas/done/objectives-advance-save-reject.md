---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Objectives screen: a rejecting store.save/load must not wedge the page

If the injected store.save rejects, the advance button stays disabled and the page stays aria-busy on a rejecting load.
Treat a rejection like !ok: show "Could not save. Try again." and re-enable the button.
