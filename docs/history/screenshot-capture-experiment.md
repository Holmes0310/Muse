# Screenshot Collection Feasibility Probe (Archived)

Historical record of the feasibility probe. The feature is now integrated into
Muse's inspiration library; current code and instructions are in
lib/inspiration/capture/. The former experiment page redirects to the library.

## Run locally on macOS

```sh
MUSE_CAPTURE_EXPERIMENT=1 npm run dev -- --hostname 127.0.0.1 --port 3000
```

Open `http://localhost:3000/experiments/screenshot-capture` in the same
browser/profile used for Muse. Enable the switch, save a system screenshot to
Desktop, then disable the switch. Open Muse in another tab in that same browser
to see the dated screenshot library. Reload an already-open library to refresh it.

## Boundaries

- Development-only, explicit environment opt-in, loopback same-origin requests.
  Each request also verifies the current process's listening socket using macOS
  lsof. Wildcard/network bindings and unverifiable listeners are rejected.
- Only top-level new Desktop PNG/JPEG files with a screenshot filename AND the
  macOS `kMDItemIsScreenCapture` attribute. Custom capture tools/names, HEIC,
  clipboard-only screenshots and alternate save folders are not supported.
- Existing files are excluded at each enable. Re-enabling does not backfill.
- Waits for a stable size/modification time, then checks again during the read.
- Originals and thumbnails are saved to the browser's existing Muse IndexedDB.
  The enabled-by-default "入库后移至废纸篓" option moves the delivered Desktop
  screenshot into a recoverable private Muse folder in macOS Trash only after
  the browser confirms the IndexedDB transaction has completed. Turning the
  option off preserves the Desktop copy. Existing/undelivered/changed files
  are not moved, and a failed trash operation retains the Desktop file.
- New items remain unreviewed; analysis is pending. No AI/provider requests.
- Page must remain open. Background throttling/sleep may delay collection;
  sessions expire after ten minutes without polling. No daemon or auto-start.
- One collecting tab at a time. Tokens are in memory only; page reload stops
  collection. Without the explicit stop reaching the server, the lease expires.
- Maximum image size 20 MB. Only one image is returned per polling request.
- macOS may require Desktop access for the application running the dev server.
- The feature is local, not suitable for a remotely hosted Muse server.

## Verification (2026-10-16)

- Unit/integration tests cover baseline exclusion, stable writes, metadata,
  symlink rejection, token/lease/stop behavior, local-only guard, IndexedDB
  persistence, unreviewed state and preservation of manual edits on retries.
- Browser experiment used an image of this page, written to Desktop with a
  simulated macOS screenshot attribute. It appeared once in the experiment
  and in the real Muse library, with an original preview and pending analysis.
- A second fixture created while stopped was not imported when re-enabled.
- This verifies simulated file arrival, not the physical macOS shortcut.
  One real screenshot by the user remains the final environment check.
- First full suite: 122/122 passed. After adding the socket-binding regression,
  the full suite reported 122 passed and one timeout waiting for an alert in the
  existing LinkComposer test. That test passed when rerun alone, without code
  changes. All nine capture-specific tests passed.
  Changed-file lint and TypeScript passed; repository-wide lint has two preexisting hook errors in
  AssetPreviewDialog.tsx and MuseShell.tsx, outside this experiment.

Before production adoption, agree on the permanent library control, lifecycle
when leaving the page, consent/error UX, and whether a desktop companion is
needed for reliable collection when the browser is closed.

## Real Screenshot Fix (2026-10-17)

The first probe missed real macOS screenshots: `xattr -p` printed the binary
plist only up to its NUL bytes, so plutil could not read the truncated trailer.
The text plist used in the initial browser fixture did not expose this failure.
Metadata is now read with `xattr -px` and decoded back to the complete binary
value before parsing. A regression test uses the actual binary screenshot flag.
All ten capture tests, changed-file lint and TypeScript checks pass.
The header's Muse link now opens a separate tab, keeping the collection page
and its polling session alive while the user checks the main library.
Browser validation used bytes and the unchanged binary metadata of the user's
2026-10-16 system screenshot, written as a new Desktop fixture after enabling.
The fixture appeared automatically in the capture page and in Muse's dated
library as an unreviewed image. The original user screenshot was untouched.
Full regression at this checkpoint: 124/124 tests passed.

## Desktop Cleanup (2026-10-17)

The cleanup setting is fixed for each collecting session. Requests from an older
client without the explicit setting keep their originals. Acknowledgments check
that the image was delivered and that the current file still has the same inode,
size and modification time. A repeat acknowledgment returns the earlier result.
Trash destinations are private, unique directories so existing files cannot be
overwritten. Cleanup failures produce a warning after the image is saved, without
re-importing the image or deleting its original. No permanent deletion is used.
The move checks the expected file identity again after preparing the destination
and after moving. If a concurrent edit is detected, it restores the newer file
without overwriting any newly created Desktop item; if restoration conflicts,
the newer version remains recoverable in Trash and the user is told where it is.
Browser validation confirmed that the test file disappeared from Desktop after
the save acknowledgment and remained viewable from Muse after a page reload.
Final checks: 132/132 tests, TypeScript and changed-file ESLint passed.
