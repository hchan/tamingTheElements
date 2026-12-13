# css-dead-hero-slot-rules

status: done
added: 2026-12-08
sim: no
size: S

Deleted dead CSS rules (.heroSlots, .heroSlots li, .heroSlot, .heroSlot.heroActive, .heroSlotFace, .heroSlotName, .heroTile.heroPicked, .heroTile.heroCursor, the :has(.heroSlotClear) .heroSlot rule). Each proved unused outside CSS/docs/ideas by git grep. .heroSlotLabel kept (pinned by a test). No visual check run.
