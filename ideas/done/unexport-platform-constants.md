---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport platform constants used only in their own file

Dropped `export` on PAD_MAX_BUTTON, EXPORT_FORMAT, CHANNEL_NAME, DB_VERSION, MAX_BACKUPS, REPLAY_DB, MAX_REPLAYS in src/game/platform
(`git grep -lw` showed only the defining file). No behaviour change.
