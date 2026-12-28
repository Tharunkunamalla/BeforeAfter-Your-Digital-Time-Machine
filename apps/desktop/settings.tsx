import { useState, useEffect } from "react";
import {
  alternateKeys,
  defaults,
  previewSite,
  type Prefs,
} from "../../packages/model";
import {
  use,
  save,
  configure,
  refresh,
  call,
  action,
  warn,
  feedback,
  checkUpdates,
  browsers,
  installUpdate,
} from "./store";
import { Modal } from "./dialogs";
import logo from "../../logo.svg";
function Connect() {
  const profiles = use((s) => s.profiles);
  const [selected, select] = useState("");
  const n = use((s) => s.connected),
    [available, detect] = useState<string[]>(),
    [folder, show] = useState(""),
    [busy, working] = useState(false);
  useEffect(() => {
    call<string[]>("browsers").then(detect).catch(warn);
  }, []);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!use.getState().scanning && !use.getState().busy)
        browsers().catch(warn);
    }, 5000);
    return () => clearInterval(timer);
  }, []);
  async function connect(browser: string) {
    working(true);
    try {
      const path = await call<string>("connect", browser);
      select(browser);
      show(path);
      await refresh();
    } finally {
      working(false);
    }
  }
  return (
    <section className="browser-connect">
      <h3>Browser tabs · {n ? n + " connected" : "Not connected"}</h3>
      {profiles.map(({ browser, count }, i) => (
        <small key={i}>
          {browser === "Chromium" ? "Chrome" : browser} · {count} eligible{" "}
          {count === 1 ? "tab" : "tabs"}
        </small>
      ))}
      <p>
        Bring back tabs, pinned sites and groups. Eligible addresses are cached
        on this computer. Private tabs stay out.
      </p>
      <div className="row">
        {available?.map((name) => (
          <button
            className="primary"
            disabled={busy}
            key={name}
            onClick={() => connect(name)}
          >
            Connect {name}
          </button>
        ))}
      </div>
      {available?.length === 0 && (
        <small>
          No supported browser detected in standard install folders. Install
          Chrome, Edge or Brave.
        </small>
      )}
      {folder &&
        !profiles.some(
          (p) => (p.browser === "Chromium" ? "Chrome" : p.browser) === selected,
        ) && (
          <div className="guide">
            <b>Finish once in {selected}</b>
            <p>
              Copy the folder path below. In the Extensions tab, turn on
              Developer mode, choose Load unpacked, paste the path and click
              Select Folder. If already installed, reload ReDock. This page
              checks the connection automatically.
            </p>
            <input
              aria-label="Extension folder"
              readOnly
              value={folder}
              onFocus={(e) => e.target.select()}
            />
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(folder);
                warn("Folder path copied");
              }}
            >
              Copy folder path
            </button>
            <small>Waiting for the browser…</small>
          </div>
        )}
      <button
        onClick={async () => {
          await refresh();
          warn(
            use.getState().connected
              ? "Browser connected"
              : "Waiting for the extension",
          );
        }}
      >
        Test connection
      </button>
    </section>
  );
}
export function Welcome() {
  const { prefs } = use(),
    [step, next] = useState(0);
  const finish = async (capture = false) => {
    await save({ prefs: { ...prefs, onboard: true } });
    if (capture) await action("capture");
  };
  return (
    <Modal
      title={
        [
          "Your workspace, exactly where you left it.",
          "What comes back?",
          "Connect your browser",
          "Your data stays here",
          "Make your first capture",
        ][step]
      }
    >
      <div className="welcome">
        <img src={logo} width="76" alt="ReDock" />
      </div>
      {
        [
          <p>
            Leave everything. Lose nothing. Save the windows you need and return
            when you’re ready.
          </p>,
          <p>
            Capture desktop apps and accessible folders. Attach documents and VS
            Code projects manually. Unsaved work, shell sessions and app memory
            stay in their original apps.
          </p>,
          <Connect />,
          <div>
            <p>
              Local records are encrypted for your Windows account. Automatic
              snapshots are optional.
            </p>
            <select
              value={prefs.minutes}
              onChange={(e) =>
                save({ prefs: { ...prefs, minutes: +e.target.value } })
              }
            >
              {[0, 5, 15, 30, 60].map((n) => (
                <option key={n} value={n}>
                  {n ? "Every " + n + " minutes" : "Disabled"}
                </option>
              ))}
            </select>
          </div>,
          <p>
            Review your current windows before saving. You can change your
            capture preferences in Settings.
          </p>,
        ][step]
      }
      <footer>
        <button onClick={() => finish()}>Skip setup</button>
        <button
          className="primary"
          onClick={() => (step === 4 ? finish(true) : next(step + 1))}
        >
          {step === 4
            ? "Review workspace"
            : step === 2
              ? "Continue"
              : "Continue"}
        </button>
      </footer>
    </Modal>
  );
}
export function Settings() {
  const {
      prefs,
      items,
      size,
      conflicts,
      checking,
      updateStatus,
      updateVersion,
      busy,
    } = use(),
    [p, change] = useState(prefs);
  const patch = (v: Partial<Prefs>) => change({ ...p, ...v });
  const checks = {
    apps: "Applications",
    folders: "Explorer folders",
    browser: "Browser tabs",
    layout: "Window layouts",
    titles: "Store private titles in workspaces",
    reuse: "Reuse existing windows and tabs",
    position: "Apply saved positions",
    tray: "Close to tray",
    compact: "Compact interface",
    paused: "Pause automatic snapshots",
  };
  const field = (key: keyof Prefs, label: string, numeric = false) => (
    <label key={key}>
      {label}
      <input
        type={numeric ? "number" : "text"}
        min={key === "minutes" ? 0 : 1}
        value={String(p[key])}
        onChange={(e) =>
          patch({ [key]: numeric ? Number(e.target.value) : e.target.value })
        }
      />
    </label>
  );
  async function apply() {
    if (
      p.days < 1 ||
      p.limit < 1 ||
      p.minutes < 0 ||
      (p.minutes > 0 && p.minutes < 1)
    )
      return warn("Check snapshot limits");
    const keys = p.shortcuts.filter(Boolean);
    if (new Set(keys).size !== keys.length)
      return warn("Choose a different shortcut for each action");
    if (
      previewSite(p.site) === defaults.site &&
      p.site.trim().replace(/\/$/, "") !== defaults.site.slice(0, -1)
    )
      return warn(
        "Use the default share site or enter a valid public HTTPS URL",
      );
    try {
      if (p.startup !== prefs.startup) await call("startup", p.startup);
      await call("checkpoint", null);
      await save({ prefs: { ...p, site: previewSite(p.site) } });
    } catch (error) {
      if (p.startup !== prefs.startup)
        await call("startup", prefs.startup).catch(warn);
      use.setState({ prefs });
      return warn("Could not save preferences · " + String(error));
    }
    if (p.autoUpdates && !prefs.autoUpdates) void checkUpdates();
    warn("Preferences saved");
    await configure(p);
    await refresh();
  }
  return (
    <div className="settings">
      <header>
        <h1>Settings</h1>
        <button className="primary" onClick={apply}>
          Save changes
        </button>
      </header>
      <section>
        <h3>General</h3>
        {field("name", "Display name")}
        <label>
          Theme
          <select
            value={p.theme}
            onChange={(e) => {
              const theme = e.target.value;
              patch({ theme });
              void save({ prefs: { ...use.getState().prefs, theme } });
            }}
          >
            {["dark", "light", "system"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Restore mode
          <select
            value={p.mode}
            onChange={(e) => patch({ mode: e.target.value })}
          >
            {["Merge", "Switch", "Selective"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </section>
      <section>
        <h3>Windows startup</h3>
        <label>
          Launch at sign-in
          <input
            type="checkbox"
            checked={p.startup}
            onChange={(e) =>
              patch({
                startup: e.target.checked,
                resumeAtLogin: p.resumeAtLogin && e.target.checked,
              })
            }
          />
        </label>
        <label>
          Start minimized in the tray
          <input
            type="checkbox"
            disabled={!p.startup}
            checked={p.startup && p.minimized}
            onChange={(e) => patch({ minimized: e.target.checked })}
          />
        </label>
        <small>Opening ReDock yourself always shows the main window.</small>
        <label>
          Restore previous session at sign-in
          <input
            type="checkbox"
            checked={p.resumeAtLogin}
            onChange={(e) =>
              patch(
                e.target.checked
                  ? { resumeAtLogin: true, startup: true, onShutdown: true }
                  : { resumeAtLogin: false },
              )
            }
          />
        </label>
        <small>
          Enabling this also turns on sign-in launch and shutdown snapshots.
          ReDock reopens supported items from the last shutdown once, alongside
          existing windows. Pausing automatic snapshots pauses this feature.
        </small>
      </section>
      <section>
        <h3>Capture and restore</h3>
        {Object.entries(checks).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type="checkbox"
              checked={!!p[key as keyof Prefs]}
              onChange={(e) => patch({ [key]: e.target.checked })}
            />
          </label>
        ))}
        {field("exclude", "Excluded app names, comma separated")}
        {field("domains", "Excluded web domains, comma separated")}
        {field("site", "Share preview site URL")}
        <button onClick={() => patch({ site: defaults.site })}>
          Use ReDock public site
        </button>
      </section>
      <section>
        <h3>Automatic history</h3>
        <label>
          Snapshot when Windows locks
          <input
            type="checkbox"
            checked={p.onLock}
            onChange={(e) => patch({ onLock: e.target.checked })}
          />
        </label>
        <label>
          Snapshot before shutdown or sign-out
          <input
            type="checkbox"
            checked={p.onShutdown}
            onChange={(e) =>
              patch({
                onShutdown: e.target.checked,
                resumeAtLogin: p.resumeAtLogin && e.target.checked,
              })
            }
          />
        </label>
        <small>
          Shutdown saves the most recent background scan, normally refreshed
          every 30 seconds. ReDock must be running. Pausing automatic snapshots
          stops both options.
        </small>
        {field("minutes", "Interval in minutes · 0 disables", true)}
        {field("days", "Keep days", true)}
        {field("limit", "Automatic history budget in MB", true)}
        <button
          onClick={() =>
            confirm("Clear unpinned automatic history?") &&
            save({ items: items.filter((x) => !x.auto || x.favorite) })
          }
        >
          Clear automatic history
        </button>
      </section>
      <section>
        <h3>Notifications and sounds</h3>
        <small>
          Get feedback for saves, restores and shortcut conflicts. Automatic
          snapshots stay silent.
        </small>
        <label>
          Desktop notifications
          <input
            type="checkbox"
            checked={p.notifications}
            onChange={(e) => patch({ notifications: e.target.checked })}
          />
        </label>
        <label>
          Confirmation sounds
          <input
            type="checkbox"
            checked={p.sounds}
            onChange={(e) => patch({ sounds: e.target.checked })}
          />
        </label>
        <button
          disabled={!p.sounds && !p.notifications}
          onClick={() =>
            feedback("ReDock preview", "This is a test notification", false, p)
          }
        >
          Test feedback
        </button>
      </section>
      <section>
        <h3>Shortcuts</h3>
        <small>
          Press a shortcut in a field to record it. Backspace disables it. Save
          changes to register.
        </small>
        {[
          "Capture",
          "Last workspace",
          "Switcher",
          "Timeline",
          "Quick snapshot",
        ].map((x, i) => (
          <label key={x}>
            {x}
            <input
              aria-label={x + " shortcut"}
              placeholder="Disabled"
              onKeyDown={(e) => {
                if (e.key === "Tab") return;
                e.preventDefault();
                const clear = ["Backspace", "Delete"].includes(e.key);
                if (
                  !clear &&
                  (!(e.altKey || e.ctrlKey) ||
                    !/^([A-Z]|[0-9]|Space|F([1-9]|1[0-2]))$/.test(
                      e.code.replace(/^(Key|Digit)/, ""),
                    ))
                )
                  return;
                const value = clear
                  ? ""
                  : [
                      e.ctrlKey && "Ctrl",
                      e.altKey && "Alt",
                      e.shiftKey && "Shift",
                      e.code.replace(/^(Key|Digit)/, ""),
                    ]
                      .filter(Boolean)
                      .join("+");
                patch({
                  shortcuts: p.shortcuts.map((v, j) => (i === j ? value : v)),
                });
              }}
              value={p.shortcuts[i]}
              onChange={(e) =>
                patch({
                  shortcuts: p.shortcuts.map((v, j) =>
                    j === i ? e.target.value : v,
                  ),
                })
              }
            />
          </label>
        ))}
        {conflicts.length > 0 && (
          <>
            <p className="accent" role="alert">
              Windows could not register {conflicts.join(", ")}. Quit any older
              copy from the tray and retry, or try alternate keys.
            </p>
            <button onClick={() => void configure(prefs)}>
              Retry saved shortcuts
            </button>
            <button
              onClick={() =>
                patch({ shortcuts: alternateKeys(p.shortcuts, conflicts) })
              }
            >
              Suggest alternatives
            </button>
            <small>
              Review the keys above and save changes to test availability.
            </small>
          </>
        )}
        <button onClick={() => patch({ shortcuts: defaults.shortcuts })}>
          Reset shortcuts
        </button>
      </section>
      <Connect />
      <section>
        <h3>ReDock · 0.4.0</h3>
        <label>
          Automatic updates
          <input
            type="checkbox"
            checked={p.autoUpdates}
            onChange={(e) => patch({ autoUpdates: e.target.checked })}
          />
        </label>
        <small>
          Check at launch and every 12 hours. Download verified updates
          automatically and choose when to restart.
        </small>
        <p role="status">{updateStatus}</p>
        {updateVersion ? (
          <button
            disabled={busy || checking}
            className="primary"
            onClick={installUpdate}
          >
            Install and restart
          </button>
        ) : (
          <button disabled={checking} onClick={checkUpdates}>
            Check for updates
          </button>
        )}
        <p>Local SQLite library · {(size / 1048576).toFixed(2)} MB</p>
        <button
          onClick={async () => {
            if (
              confirm("Permanently erase all workspaces, history and settings?")
            ) {
              await call("erase");
              location.reload();
            }
          }}
        >
          Delete local data
        </button>
      </section>
    </div>
  );
}
