---
status: done
added: 2026-12-15
priority: medium
---

# Assist chip writes its variant to the form

The assist chip in `team-stack.ts` kept its choice in a local map, so `assistLead`, `assistPartner` and `assistPartner2` (read by `parsePick`) were never submitted and every assist stayed alpha.

Done: `TeamStackProps.assistFields` names one hidden input per row; the stack keeps each input's value (0 to 2) in sync on update and on every cycle. `RosterOptions.assistFields` passes the names for the first team, set only by the Versus picker. The chip stays absent while `ASSIST_ENABLED` is false, so nothing is visible yet. Test: `team-stack.dom.test.ts` cycles the chip, reads FormData and checks `parsePick` returns the variant.
