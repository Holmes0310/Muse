# Muse Screenshot Collection

The inspiration library owns the collection controls. MuseShell owns the client
controller so changing workspace does not stop collection. IndexedDB liveQuery
keeps all mounted library views up to date after a committed screenshot save.

Run normally with npm run dev, or npm run build followed by npm start.
Both scripts bind to loopback. The feature supports local macOS and can be
disabled with MUSE_DESKTOP_CAPTURE=0. No experimental flag is required.

## Boundaries

- POST /api/inspiration/screenshot-capture handles status/start/poll/ack/stop.
- Origin/Host/header checks and actual socket binding checks protect each action.
- The server only scans the top level of the fixed user Desktop folder.
- Only new files with a system screenshot name, PNG/JPEG bytes and macOS
  screenshot metadata are sent; preexisting files and symlinks are excluded.
- Original bytes and thumbnails commit to IndexedDB before cleanup is confirmed.
- Desktop cleanup checks the delivered identity before and after moving into a
  unique recoverable Trash folder. Changed files are retained/restored without
  overwriting a new Desktop file; a conflict leaves a recoverable Trash copy.
- No AI requests, permanent deletion, desktop daemon or automatic startup.
- The browser page and local server must stay open. Background throttling may
  delay updates. Reload/close stops capture; explicit enable starts a fresh baseline.
- One session at a time, ten-minute lease without polling, 20 MB per image.
- Existing screenshot-experiment source IDs are retained to preserve the user's
  dated libraries. No data migration or duplicate daily source is introduced.
- The old experiment page redirects to /?view=library; its API forwards to the
  same service for compatibility with already-open clients.

Collector/filesystem tests cover exclusion, stable writes, metadata, tokens,
cleanup acknowledgment and change/restore races. Client tests cover save-before-
ack ordering, failed saves, cancellation and late start responses. A real Dexie
integration test verifies new images appear without reloading the library.
