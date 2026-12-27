# BeforeAfter

**Leave everything. Lose nothing.**

BeforeAfter is a Windows workspace manager and a separate interactive React website. Save a set of supported resources, return to a previous layout or open selected items. Save edits in the original apps before switching. BeforeAfter cannot recover process memory, unsaved documents, login state, playback or running commands.

## Install the Windows preview

1. Sign in to GitHub and open [Windows builds](https://github.com/Tharunkunamalla/BeforeAfter-Your-Digital-Time-Machine/actions/workflows/windows.yml). Select a successful run and download **BeforeAfter-Windows**. Build artifacts expire.
2. Extract the archive. Under `apps/desktop/src-tauri/target/release/bundle/nsis`, run `BeforeAfter_0.1.0_x64-setup.exe` for the current user. The MSI alternative is under `bundle/msi`. Use one installer. Both are unsigned. Verify the source and build before running.
3. Open BeforeAfter. Choose a capture interval or keep automatic snapshots disabled. Capture a workspace and review individual items. Use Add to attach known document paths or a VS Code folder.
4. Restore in Merge mode to keep your work open. Switch takes a snapshot and minimizes other windows. Selective starts with an empty selection. Requests to open files and browser URLs may be unverified. See the report before retrying.
5. Closing to the tray is enabled by default. Use Quit in the tray menu before upgrading or uninstalling. Windows WebView2 Runtime is required.

## Browser extension

The desktop works without the extension. The optional bridge needs an open browser profile for profile-specific restores.

1. Open `chrome://extensions`, `edge://extensions` or `brave://extensions`. Enable developer mode, load unpacked and select `apps/extension/dist`. Copy the 32-letter extension ID.
2. In PowerShell at the extracted archive root or source root, run the following with the actual ID. Close existing bridge connections before replacing an installation.

```powershell
.\scripts\bridge.ps1 -ExtensionId YOUR_EXTENSION_ID
```

The script copies the host and a restricted manifest to `%LOCALAPPDATA%\BeforeAfter\Bridge`. It registers the current user under Chrome, Edge and Brave. Only one approved extension ID is supported at a time. Reload the extension, open its popup and click Reconnect. Check Settings in BeforeAfter. A popup save is queued until the desktop refreshes. Use Home refresh to consume it immediately.

To disconnect, remove the unpacked extension, close connected browsers, then run the following.

```powershell
.\scripts\bridge.ps1 -ExtensionId YOUR_EXTENSION_ID -Remove
```

The desktop uninstaller does not remove this separate registration or private history. Delete local data from Settings before uninstalling if desired. Store distribution requires a stable approved ID, reviewed permissions and separate browser store submissions. No extension is installed silently.

## Keyboard

| Shortcut | Action |
| --- | --- |
| Ctrl + Alt + S | Capture and review |
| Ctrl + Alt + R | Review the most recent workspace for restore |
| Ctrl + Alt + Space | Quick switcher |
| Ctrl + Alt + T | Timeline |
| Ctrl + Alt + Q | Quick snapshot |

In the switcher, type a name, tag, collection or resource. Use arrows and Enter, Tab for favorites, Escape to hide. Change or clear the defaults in Settings.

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
cargo build --release --bin beforeafter-host --manifest-path apps/desktop/src-tauri/Cargo.toml
node scripts/check-host.mjs
npm run desktop -- build
```

For a clean hosted build run the manual Windows workflow. The extension and static website are under their respective dist directories. The Rust target directory contains the Windows host and bundle paths above. To regenerate icons use `npm run desktop -- icon ../../logo.svg`.

The optional Windows smoke test requires playwright-core on the Node module path and .NET Framework 4.x. Run `node scripts/windows-smoke.cjs` in an isolated test session with BeforeAfter closed. It uses a temporary local library, a fixture window and a temporary WebView2 debugging port on loopback. It registers the default shortcuts while running. It leaves test files under the system temporary folder.

## Website and sharing

Serve `apps/web/dist` as static files. After building the NSIS installer, run `.\scripts\package-site.ps1` to rebuild the website with a direct, bundled Windows download. You can supply a custom installer path with `-Installer`. Set `VITE_DOWNLOAD_URL` when building to point at a trusted Windows download. By default, buttons point to the GitHub Actions workflow. No website deployment or public release is required for local use. The website's sample windows illustrate the workflow. Desktop records are created by users or real capture.

To make share links accessible to others, set the deployed website URL in desktop Settings. The default localhost address is for development. Review each public URL path and type a public name and description. Shared links use a compressed fragment with a 4,500-byte compressed limit. The file option allows up to 200 KB. A recipient can download the file and use Import on Home. No imported application is launched. Recommendations must be mapped manually by adding a trusted app. Only open links you trust.

## Data and limitations

- SQLite at `%LOCALAPPDATA%\BeforeAfter\library.db` uses WAL and current-user DPAPI for record payloads. Record IDs, sizes and access patterns remain visible. Processes with access to the same account can read the data. This is not protection from a compromised account.
- The browser host keeps the latest filtered tab set locally. Private tabs, internal schemes, credentials in URL authority, fragments and common sensitive query names are excluded. Domain exclusions apply to new captures. Arbitrary URLs and labels may still contain private information. Disable the extension before erasing the library. Shared exports omit local paths, query strings, fragments and window titles. Shared files and links are readable by anyone who receives them.
- Explorer uses Shell COM through built-in Windows PowerShell. Only a resolvable filesystem view per window is available. Terminal directories and projects are manual. Application icons are best effort. Desktop previews use rectangles, never screenshots.
- Reuse relies on executable or folder path and browser profile. Single-instance apps, elevated windows, multiple browser windows and changes to displays can affect results. Position and state requests are best effort. A detected window does not verify its internal contents.
- See [progress and open work](PROGRESS.md) for the current verification boundary.

## Repository map

```text
.github/workflows/windows.yml
apps/
  desktop/
    index.html  main.tsx  dialogs.tsx  library.tsx  settings.tsx
    store.ts  style.css  vite.config.ts
    src-tauri/
      Cargo.toml  Cargo.lock  build.rs  tauri.conf.json
      icons/{128x128.png,icon.ico,icon.png}
      src/{main,capture,restore,storage,library,icons}.rs
  extension/
    index.html  main.tsx  background.ts  style.css  vite.config.ts
    public/{manifest.json,icon.png}
  native-host/main.rs
  web/{index.html,main.tsx,demo.tsx,style.css,vite.config.ts}
packages/{model,share}.ts
scripts/{bridge.ps1,check-host.mjs,windows-smoke.cjs,package-site.ps1}
tests/{library.test.ts,extension.test.ts,BeforeAfterFixture.cs}
.gitignore  logo.svg  package.json  package-lock.json  tsconfig.json
PLAN.md  PROGRESS.md  README.md
```
