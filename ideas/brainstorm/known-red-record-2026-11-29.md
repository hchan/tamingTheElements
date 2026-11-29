---
status: brainstorm
added: 2026-11-29
---

# Record the three nightly known-reds

sim: no | size: small | blocked-by: none

Add the three records from the nightly Do next lines to tools/ci/known-red.json (shared file, one builder): tests/e2e/responsive.spec.ts 'menu, help, garrison and battle fit the viewport', tests/e2e/roster24-shot.spec.ts 'ouroth wyrm-coil: cast shots, no page errors', tests/e2e/tour-tile-name-size.spec.ts 'tour tile names are 16 px and not clipped at 1280x720'. Tier P2, firstSeen 2026-11-28, with an idea link each. Check the existing format and any test over known-red.json first.
