# Screenshot Capture Integration Verification

## Delivered

- Capture controls live in Muse's inspiration library; the root shell owns the
  session so switching to conversation keeps collection running.
- New screenshots commit original bytes and thumbnails to the existing browser
  database. The library updates through Dexie liveQuery without reloading.
- The existing dated screenshot source IDs, user assets and manual edits are
  preserved. Capture does not call an AI provider or confirm organization.
- Desktop cleanup remains optional, enabled by default, and occurs only after
  storage commits. Files go to recoverable Trash with identity/race protection.
- Normal dev and production startup support local macOS without experiment flags.
- Legacy page links redirect to the library; the old API forwards to the same
  service. Loopback origin/Host and actual socket checks remain enforced.
- Closing/reloading the whole page stops capture; enabling begins a new baseline.

## Evidence

- Production build: passed (`npm run build`).
- Production startup: passed (`npm start -- --port 3000`).
- Full regression: 146 tests passed across 40 files.
- TypeScript: passed as part of the production build.
- Capture modules, library changes and routes: targeted ESLint passed.
- Repository-wide ESLint still reports the two previously existing synchronous
  effect/setState errors in AssetPreviewDialog.tsx and MuseShell.tsx. They were
  not introduced by this integration and were left outside the change scope.
- Capture status returned available for localhost and 127.0.0.1. NextRequest-based
  tests cover canonicalized IPv4/IPv6 addresses while rejecting origin/Host mismatch.
- Legacy trial page: HTTP 307 to /?view=library.
- Browser test: enabled from the library, switched to conversation, generated a
  test image with real macOS binary screenshot metadata on Desktop, observed
  the saved count advance in conversation, then returned to the dated library
  without refreshing and saw the image and successful Trash cleanup count.
- Filesystem check: the test image was no longer on Desktop after acknowledgment.
- At 375x812, sidebar width was 56, main area was x=56..375, and document width
  was 375; controls were visible and no horizontal overflow was observed.
- At 1280x900, the expanded sidebar, capture toolbar, library filters and assets
  were visually checked. Temporary viewport overrides were reset afterward.
- Capture was left off for user review. The production server remains on port 3000.

The physical screenshot shortcut was previously verified by the user. Automated
browser validation reproduces the same file arrival/metadata without synthesizing
an operating-system keyboard shortcut.
