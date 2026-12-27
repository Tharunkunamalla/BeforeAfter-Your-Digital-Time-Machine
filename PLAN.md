# BeforeAfter implementation plan
1. Bootstrap React, Vite and Tauri. Keep a single typed workspace model. Persist local records transactionally with SQLite and protect payloads using current-user DPAPI. Verify CRUD and settings across restart.
2. Enumerate visible Windows applications off the UI thread. Use Shell automation for folder paths. Save monitor-relative bounds. Validate local launch targets, reuse compatible windows, and distinguish dispatch from observed results. Test missing files and monitor loss.
3. Connect Chromium via an origin-restricted native host. Capture only normal web tabs and filter secrets. Test disconnection, grouping and duplicate prevention.
4. Build dashboard, editor, timeline, comparison, retention, tray and shortcut palette on real records. Save before focus switching. Exercise keyboard, light, dark and reduced motion.
5. Share only reviewed public references. Validate portable files and bounded compressed fragments in both clients. Test malicious input and local metadata exclusion.
6. Build the interactive marketing site and extension popup. Typecheck, run tests, package Windows binaries on a Windows runner and record outstanding manual checks before release.
