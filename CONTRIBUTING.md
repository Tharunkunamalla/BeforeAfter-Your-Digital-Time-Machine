# Contributing to BeforeAfter

Found a bug or have an idea? [Open an issue](https://github.com/Tharunkunamalla/BeforeAfter-Your-Digital-Time-Machine/issues/new) with what you tried, what you expected and what happened. For a feature, describe the task someone would use it for.

## Run the website first

Fork the repository, clone your fork and open a terminal at the repository root. With Node.js 22.12 or newer and npm installed, run

```sh
git switch -c fix/timeline-keyboard
npm ci
npm run dev
```

Choose a branch name that describes your change. Open the local URL printed by Vite. The website uses simulated workspaces, so you can work on it without installing the Windows app.

## Find the right code

| Area | Start here | What to check |
| --- | --- | --- |
| Website | `apps/web` | Try Coding, Study and Gaming at phone and desktop widths |
| Desktop interface | `apps/desktop` | Check both themes, keyboard navigation and long workspace names |
| Windows integration | `apps/desktop/src-tauri/src` | Capture a disposable workspace and review the restore report |
| Browser tabs | `apps/extension` and `apps/native-host` | Test connection and disconnection with a separate browser profile |
| Shared data | `packages` and `tests` | Add a regression test using fictional data |

For desktop work, follow the [Windows prerequisites and build steps](README.md#development). Quit any running copy from the tray before starting `npm run desktop -- dev`. Use a separate test account for changes that affect real windows or saved data.

## Submit a pull request

1. Run `npm run check`, `npm test` and `npm run build` from the repository root. For Rust changes, also run `cargo test --release --manifest-path apps/desktop/src-tauri/Cargo.toml` on Windows.
2. Review `git diff` and `git status`. Keep personal URLs, window titles, local databases, credentials and generated installers out of commits and screenshots.
3. Commit your changes, push your branch to your fork and open a pull request against `main`. Link the issue, describe how to reproduce the change and list which checks you ran. Include a screenshot for visible changes.

If a check needs hardware or a Windows environment you don't have, mention that in the pull request.
