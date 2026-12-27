import { useState } from "react";
import { defaults, type Prefs } from "../../packages/model";
import { use, save, configure, refresh, call, action, warn } from "./store";
import { Modal } from "./dialogs";
import logo from "../../logo.svg";
function Connect() {
  const n = use((s) => s.connected);
  return (
    <section>
      <h3>Chromium bridge · {n ? n + " connected" : "Offline"}</h3>
      <p>
        Load the unpacked extension in Chrome, Edge or Brave. Run
        scripts/bridge.ps1 with its ID, then reconnect in the popup. The bridge
        periodically caches eligible tab URLs and titles on this PC.
      </p>
      <button onClick={() => refresh().then(() => warn("Connection checked"))}>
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
        <img src={logo} width="76" alt="BeforeAfter" />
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
              ? "Continue without testing"
              : "Continue"}
        </button>
      </footer>
    </Modal>
  );
}
export function Settings() {
  const { prefs, items, size } = use(),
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
    await save({ prefs: p });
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
            onChange={(e) => patch({ theme: e.target.value })}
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
      </section>
      <section>
        <h3>Automatic history</h3>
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
        <h3>Shortcuts</h3>
        <small>Clear a shortcut to disable it.</small>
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
        <button onClick={() => patch({ shortcuts: defaults.shortcuts })}>
          Reset shortcuts
        </button>
      </section>
      <Connect />
      <section>
        <h3>BeforeAfter · 0.1.0</h3>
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
