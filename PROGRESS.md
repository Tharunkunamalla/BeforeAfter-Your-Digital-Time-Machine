# BeforeAfter 0.1.0 preview

## Implemented

- React, TypeScript, Vite and Tailwind monorepo. Tauri 2, Rust, Zustand, Motion and SQLite Windows client. GSAP website. Chromium MV3 popup and native host.
- Original overlapping clock/window mark. Graphite, white and cherry red identity. Dark, light and system desktop themes and compact mode.
- Current-user DPAPI-encrypted SQLite records with an encrypted workspace index, WAL, transactions, version marker and compatibility with earlier inline records. Data is local. Each record has an 8 MB cap. Browser profile records are separate.
- Win32 enumeration, eligibility filters, selected icons, Shell COM Explorer path lookup, application-only fallback, manual document and project attachments, terminal working directories, work-area-relative bounds, window state and monitor fallback.
- Live capture, editor, search, sorting, favorites, collections, archive, trash and recovery. Merge, Switch, selective restore, cancellation between resources, retry review, observed versus unverified result labels.
- Timeline scrubber, automatic snapshots, meaningful-change comparison, retention budget, pinning, focus return and templates. Global shortcut settings, tray, switcher, onboarding and privacy controls.
- Local Native Messaging bridge registration and removal. Popup capture, tab filtering, group metadata, browser jobs and acknowledgment. One approved extension ID per registration.
- Reviewed web links and recommendations, versioned portable files, compressed fragment previews. Scroll-driven day/night workspace illustration, switching examples, timeline, FAQs and static Windows download packaging.

## Verification

- [Verified Windows build](https://github.com/Tharunkunamalla/BeforeAfter-Your-Digital-Time-Machine/actions/runs/52099265106) at 3ec9c10 produced unsigned NSIS and MSI packages, the host, the extension and the website. The desktop test executable passed from a new empty database. The disposable Windows fixture was captured and saved, restored after restart, recognized on repeat restore, and reported missing after relocation. Trash and recovery passed. The installer UI itself was not exercised.
- The website and installer artifact contain identical NSIS files with SHA-256 89225C7C98160137E977047258E8B6017055A1E5DB9D8EDD5C930ABF1FF54D19. Subsequent repository updates cover tests and documentation.

- Local TypeScript typecheck and production builds for web, desktop and extension. Nine local tests including the Chromium adapter using browser API test doubles. The adapter test exercises ordered, pinned, grouped and skipped tabs, filtering and disconnect handling.
- Edge headless checks at 1366 × 900 and 390 × 844 for website layout, scroll save, workspace selection and FAQ expansion. Desktop UI harness at 1210 × 810 and 760 × 590 for creating an empty space, adding a URL and selective restore.
- Windows runner compiled both executables. Native Messaging binary checked with disposable storage for origin restriction, message framing, invalid profiles, unsupported URLs, queue protection and persistence across restart.
- A packaged first-launch smoke test revealed a null list in a new database. Added a native regression test and a frontend initialization guard. Use the latest verified build. Earlier CI artifacts are superseded.

## Open engineering work

- App startup at Windows login, start minimized, configurable native notifications, exit and Windows lock snapshots, persistent restore history and diagnostics UI remain open.
- The storage index is encrypted JSON in SQLite. A large library still needs incremental persistence, virtualized views, larger-scale performance measurements, stronger migration tooling and encrypted personal backup/restore. Metadata reads for the bridge and the host heartbeat add background work.
- Exact Explorer tab selection, automatic open-document discovery, automatic VS Code project detection, terminal profiles and working-directory detection are unsupported. Use a manual folder, document, project or terminal directory. Window positioning is requested, not guaranteed. No screenshots are taken.
- Restore runs sequentially. An in-flight native operation cannot be interrupted. Explorer COM lookup may wait on Windows. The retry UI is incomplete for partial browser batches. Profile-specific restore requires an open, connected profile. Browser session metadata expires from live display after 60 seconds. The latest encrypted cache can remain on disk.
- The optional screenshot mode, persistent icon cache, drag-and-drop organization, localization, one-click browser-to-desktop import and extension store distribution remain open. Larger exports require file transfer. A public site URL must be configured for public share links.
- No code signing, public release, browser store upload or website deployment. The bridge is removed separately from the app. Do not distribute as a signed production build.

## Remaining real-device checks

- Verify installation, update and uninstall for NSIS and MSI with a clean Windows account. Check WebView2 bootstrap, tray behavior, conflicting shortcuts and multi-monitor layouts including DPI changes and unplugging a display.
- Capture and reopen Chrome, VS Code, Windows Terminal and two Explorer folders together. Test documents and project folders, inaccessible windows and relocated files. Verify focus switching with existing work saved.
- Load the unpacked extension in Chrome, Edge and Brave. Verify extension ID registration, pinned and grouped tabs in multiple windows, service worker restart, disconnect mid-restore, reconnection, exclusions and unregistration.
- Exercise extended automatic retention and pinning, timeline recovery, real file exchange and public preview links across computers. Measure idle load and long-history performance before making performance claims.
