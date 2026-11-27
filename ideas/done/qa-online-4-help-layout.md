---
status: done
added: 2026-11-27
---
# Help: Back link floats under the title, nav pills wrap unevenly

What: Back sits left of the title area on its own row between title and intro; the Jump to pills form two uneven rows with two-line labels (Choosing your heroes, Watch the story) at different heights; the How to fight card is cut at the fold with the 2-column list splitting item 8 across the edge. Jump to label has low contrast on the art.

Where: Help screen (#help)

Screenshot: ~/claudetmp/qa-shots/help.png (1280x720, headless Chromium, dev build)

Status: found by QA, not fixed.

Fixed: Back now shares the title row (header.helpHead); the Jump to label and five chips use the same six equal columns as the page-link row, one line per pill, label contrast raised. The fold cut of How to fight is left as is.
