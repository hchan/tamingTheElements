---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---
# Unexport game leftovers

Drop `export` from SCENE_STATUS_CREATING (first-run-hint.ts), READY_GAP_TICKS (cast-sounds.ts), MAX_REST_SEC (online-handshake.ts): nothing else imports them. No behaviour change.
