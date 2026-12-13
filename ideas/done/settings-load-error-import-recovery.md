---
status: done
added: 2026-12-13
priority: medium
---
# Settings load-error screen offers Import save

When the stored save cannot be read (corrupt with no backup, or newer version), the Settings screen showed only an alert and Back, so the export a player was told to keep could not be re-imported. The load-error state now mounts an import-only control (no Export, no form, no Save); a successful import renders the form with "Save imported."; failed or cancelled imports show their message and stay in the error state.
