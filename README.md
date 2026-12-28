# ReDock

**Leave everything. Lose nothing.**

[Try the interactive demo](https://redock-app.pages.dev/) · [Contributor guide](CONTRIBUTING.md) · [Browse issues](https://github.com/Tharunkunamalla/ReDock/issues)

ReDock is a Windows workspace manager and a separate interactive React website. Save a set of supported resources, return to a previous layout or open selected items. Save edits in the original apps before switching. ReDock cannot recover process memory, unsaved documents, login state, playback or running commands.

## Install the Windows preview

Upgrading from BeforeAfter? Quit the previous app first. ReDock uses your existing local library if there is no new ReDock library yet. For browser capture, reconnect the browser and load the updated extension.

1. [Download ReDock for Windows x64](https://github.com/Tharunkunamalla/ReDock/releases/latest/download/ReDock-setup.exe). No sign-in or archive extraction is required.
2. The preview is unsigned. Check the SHA-256 checksum against the [latest release notes](https://github.com/Tharunkunamalla/ReDock/releases/latest) before running `ReDock-setup.exe` for the current user.
3. Open ReDock. Choose a capture interval or keep automatic snapshots disabled. Capture a workspace and review individual items. Use Add to attach known document paths or a VS Code folder.
4. Restore in Merge mode to keep your work open. Switch takes a snapshot and minimizes other windows. Selective starts with an empty selection. Requests to open files and browser URLs may be unverified. See the report before retrying.
5. Closing to the tray is enabled by default. Use Quit in the tray menu before upgrading or uninstalling. Windows WebView2 Runtime is required.

### Setup and removal

Use the 0.4.0 setup executable for the ReDock-branded install and uninstall wizards. An older installation may show its original removal screen during the upgrade. MSI uses the standard Windows Installer interface.

### Startup and session snapshots

In **Settings → Windows startup**, enable **Launch at sign-in** and optionally **Start minimized in the tray**. Choose **Save changes**. Opening ReDock manually still shows its window.

**Restore previous session at sign-in** enables sign-in launch and shutdown snapshots together. After a normal shutdown or sign-out, ReDock merges the newly recovered session with existing windows once. It skips older timeline entries and manual launches. Review your exclusions before enabling this option on a shared screen. Pausing automatic snapshots also pauses sign-in restore.

In **Automatic history**, enable lock and shutdown snapshots independently. Lock triggers a fresh capture. Shutdown, restart and sign-out save the latest filtered sample, normally refreshed every 30 seconds while ReDock runs. Look in Timeline after signing back in. The timestamp shows when the sample was taken. Pausing automatic snapshots pauses both features. Empty samples are skipped. Forced shutdowns, crashes and power loss can prevent saving. Save edits in their original applications.

### Updates

Install 0.4.0 manually if your version cannot check for updates. ReDock checks the Cloudflare update mirror with GitHub Releases as a fallback at launch and every 12 hours, downloads newer releases into memory and verifies the signed installer and version. Choose **Install and restart** in Settings when ready. Save work first. You can turn off **Automatic updates** or check manually. The update signature is separate from Windows publisher signing. The Windows installer is still unsigned.

The NSIS artwork lives in `apps/desktop/src-tauri/branding`. Regenerate the two bitmap assets on Windows with `./scripts/installer-art.ps1` after refreshing the application icons. The Windows integration workflow drives setup and removal in a disposable hosted VM and saves screenshots in the `wizard-review` artifact.

## Connect a browser

The Windows preview bundles the extension and its local host. No terminal or ID entry is needed.

1. In onboarding or Settings, choose **Connect Chrome**, **Connect Edge** or **Connect Brave**. ReDock detects standard installations and registers the local host under your Windows account for the selected browser.
2. The first time, open the browser’s extension manager. Enable Developer mode, select **Load unpacked** and choose the **BrowserExtension** directory shown in ReDock. Use **Copy folder path** to paste the location in the folder picker. If an earlier preview was loaded from a ZIP, remove that older extension and load this bundled one.
3. Check the browser name and eligible tab count in Settings. In the extension popup, choose the current window, all windows or selected tabs. Popup saves are queued until the desktop refreshes. Settings → Browser tabs controls whether tabs are included.

After an upgrade, reconnect the browser from Settings and reload the unpacked extension to pick up the new host and extension code. Normal disconnects are retried automatically. When restoring tabs, ReDock can launch a closed browser in a standard installation location. It waits up to 25 seconds for the original profile. If a different profile opens, switch to the original one and retry from the restore report. The updated extension identifies individual failed tabs for retry.

The extension is unpublished. Users must approve loading it in each browser profile. Use the extension manager to remove it before uninstalling the desktop app. The per-user bridge files remain under `%LOCALAPPDATA%\\ReDock\\Bridge`. Developers can remove that registration with `scripts/bridge.ps1 -ExtensionId jjicpimohbjhjdpjjgdcjhcgjkjkomkl -Remove` after closing connected browsers. The desktop library is separate.

## Keyboard

| Shortcut | Action |
| --- | --- |
| Ctrl + Alt + S | Capture and review |
| Ctrl + Alt + R | Review the most recent workspace for restore |
| Ctrl + Alt + Space | Quick switcher |
| Ctrl + Alt + T | Timeline |
| Ctrl + Alt + Q | Quick snapshot |

In the switcher, type a name, tag, collection or resource. Use arrows and Enter, Tab for favorites, Escape to hide. In Settings, focus a shortcut field and press a new combination, or press Backspace to disable one. Select Save changes. If Windows reports a conflict, choose another combination. Theme changes take effect immediately.

If several shortcuts are unavailable, quit any older copy from the system tray and select **Retry saved shortcuts**. **Suggest alternatives** fills in new combinations for conflicting keys only. Review them and choose **Save changes** to check availability with Windows.

### Notifications and sounds

Quick Snapshot saves in the background, even when ReDock is in the tray. Manual saves and restore results show a short desktop notification with resource counts or a warning. Automatic history stays silent. Capture and Restore open a review screen before you commit changes.

In **Settings → Notifications and sounds**, choose desktop notifications and confirmation sounds independently. **Test feedback** previews the current choices. Select **Save changes** to keep them.

## Contributing

You can help by reporting a bug, improving documentation, testing a Windows build or submitting a fix. The [contributor guide](CONTRIBUTING.md) maps the codebase, explains how to run the website without the Windows toolchain and lists the checks for a pull request.

## Development

Use Windows x64, Node 22.12 or later, npm, stable Rust MSVC, Visual Studio C++ desktop build tools, Windows SDK and WebView2. Use separate terminals for the website and desktop. Run commands from the repository root.

```powershell
npm ci
npm run dev
npm run desktop -- dev
```

### Build and verify

```powershell
npm test
npm run build
cargo test --release --manifest-path apps/desktop/src-tauri/Cargo.toml
cargo build --release --bin redock-host --manifest-path apps/desktop/src-tauri/Cargo.toml
node scripts/check-host.mjs
npm run desktop -- build --config src-tauri/browser.conf.json
```

For a clean hosted build run the manual Windows workflow. The extension and static website are under their respective dist directories. The Rust target directory contains the Windows host and bundle paths above. To regenerate icons use `npm run desktop -- icon ../../logo.svg`.

The optional Windows smoke test requires playwright-core on the Node module path and .NET Framework 4.x. Run `node scripts/windows-smoke.cjs` in an isolated test session with ReDock closed. It uses a temporary local library, a fixture window and a temporary WebView2 debugging port on loopback. It registers the default shortcuts while running. It leaves test files under the system temporary folder.

## Website and sharing

Serve `apps/web/dist` as static files. The public download buttons follow the latest GitHub release. For each Windows release, run `scripts/sign-update.ps1` with the tested versioned NSIS installer, the private signing key path and a separate output directory. The script expects the matching public key and Windows-protected password alongside the private key. Keep private credentials outside the repository. Publish `ReDock-setup.exe`, `ReDock-setup.exe.sig` and `latest.json` together under the corresponding version tag before marking it latest. Deploy the generated mirror folder to the redock-updates Cloudflare Pages project and verify the manifest and installer checksum. The main website follows the latest GitHub release without a redeploy.

For a self-contained build, run `.\scripts\package-site.ps1` after building the NSIS installer. You can supply a custom installer path with `-Installer` or set `VITE_DOWNLOAD_URL` for a different trusted download when building the website. The website's sample windows illustrate the workflow. Desktop records are created by users or real capture.

Public links use [ReDock](https://redock-app.pages.dev/) by default. Old localhost settings switch to the public site automatically. Custom HTTPS preview sites are supported. Regenerate any previously shared localhost links. Review each public URL path and type a public name and description. Shared links use a compressed fragment with a 4,500-byte compressed limit. The file option allows up to 200 KB. A recipient can download the file and use Import on Home. No imported application is launched. Recommendations must be mapped manually by adding a trusted app. Only open links you trust.

## Data and limitations

- SQLite at `%LOCALAPPDATA%\ReDock\library.db` uses WAL and current-user DPAPI for record payloads. Record IDs, sizes and access patterns remain visible. Processes with access to the same account can read the data. This is not protection from a compromised account.
- The browser host keeps the latest filtered tab set locally. Private tabs, internal schemes, credentials in URL authority, fragments and common sensitive query names are excluded. Domain exclusions apply to new captures. Arbitrary URLs and labels may still contain private information. Disable the extension before erasing the library. Shared exports omit local paths, query strings, fragments and window titles. Shared files and links are readable by anyone who receives them.
- Explorer uses Shell COM through built-in Windows PowerShell. Only a resolvable filesystem view per window is available. Terminal directories and projects are manual. Application icons are best effort. Desktop previews use rectangles, never screenshots.
- Reuse relies on executable or folder path and browser profile. Single-instance apps, elevated windows, multiple browser windows and changes to displays can affect results. Position and state requests are best effort. A detected window does not verify its internal contents.
- See [progress and open work](PROGRESS.md) for the current verification boundary.

## Project Structure

Key files and folders for contributors

```text
ReDock/
├── .github/workflows/
│   ├── windows.yml           # Build Windows installers
│   └── verify.yml            # Test setup, removal and browser integration
├── apps/
│   ├── desktop/              # Windows app · React + TypeScript
│   │   ├── main.tsx          # App shell and navigation
│   │   ├── library.tsx       # Saved workspaces and timeline
│   │   ├── dialogs.tsx       # Capture and restore dialogs
│   │   ├── settings.tsx      # Preferences and shortcuts
│   │   ├── store.ts          # Desktop state
│   │   └── src-tauri/        # Native Windows backend · Rust + Tauri
│   │       ├── branding/     # Installer and uninstaller artwork
│   │       ├── tauri.conf.json
│   │       └── src/
│   │           ├── main.rs   # App startup and native commands
│   │           ├── capture.rs # Read open windows and folders
│   │           ├── restore.rs # Reopen resources and position windows
│   │           ├── storage.rs # Local SQLite storage and Windows DPAPI
│   │           └── bridge.rs  # Browser connection setup
│   ├── extension/            # Chromium extension
│   │   ├── main.tsx          # Popup and tab selection
│   │   ├── background.ts     # Browser events and native messaging
│   │   └── public/
│   │       └── manifest.json # Extension permissions
│   ├── native-host/
│   │   └── main.rs           # Receive messages from the extension
│   └── web/                  # Interactive website · React + Vite
│       ├── main.tsx          # Landing page and shared links
│       ├── demo.tsx          # Animated desktop demo
│       └── workspaces.tsx    # Workspace previews
├── packages/
│   ├── model.ts              # Shared workspace types and logic
│   └── share.ts              # Share link and file handling
├── scripts/                  # Packaging and integration checks
├── tests/                    # Automated tests and Windows fixtures
├── package.json              # npm scripts and dependencies
├── CONTRIBUTING.md           # Contributor setup and pull requests
├── PROGRESS.md               # Verification notes and remaining work
├── README.md
└── LICENSE                   # MIT
```

## License

ReDock is available under the [MIT License](LICENSE).
