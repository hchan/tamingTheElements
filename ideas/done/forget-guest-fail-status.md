---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Settings: "Online guest forgotten." must not show when forgetting failed

`clearGuestToken` swallows errors and returns void, so Settings always says the guest was forgotten. Return a boolean and show
" Could not forget the online guest on this device." on false (storage missing or removeItem throws).
