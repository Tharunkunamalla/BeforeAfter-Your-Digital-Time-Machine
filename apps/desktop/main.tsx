import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { MotionConfig, motion } from "motion/react";
import {
  Home,
  Layers,
  History,
  Star,
  Folders,
  Share2,
  Trash2,
  Settings as Gear,
  Plus,
  PanelLeft,
  Search,
  LayoutGrid,
  List,
  Camera,
  Globe,
  Archive,
  Shapes,
  RefreshCw,
  Upload,
  ArrowRight,
  Command,
  X,
} from "lucide-react";
import { create, type Space } from "../../packages/model";
import {
  use,
  set,
  get,
  init,
  action,
  refresh,
  display,
  snapshot,
  spaces,
  warn,
  restore,
} from "./store";
import { Dialogs, importFile } from "./dialogs";
import { Card, Timeline, Gallery, Collections, Preview } from "./library";
import { Welcome, Settings } from "./settings";
import logo from "../../logo.svg";
import "@fontsource-variable/inter/index.css";
import "./style.css";
const nav = {
  Home,
  Workspaces: Layers,
  Timeline: History,
  Favorites: Star,
  Collections: Folders,
  Shared: Share2,
  Templates: Shapes,
  Archive,
  Trash: Trash2,
  Settings: Gear,
};
const match = (s: Space, q: string) =>
  [
    s.name,
    s.collection,
    s.tags,
    s.description,
    ...s.items.flatMap((x) => [x.name, x.path]),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q.toLowerCase());
function Palette() {
  const [q, type] = useState(""),
    [i, move] = useState(0),
    [tab, category] = useState(0);
  const list = spaces().filter((s) => match(s, q) && (!tab || s.favorite));
  const open = (s?: Space) => {
    if (s) restore(s, s.items, "Merge");
    else display("home").then(() => setTimeout(() => action("capture"), 150));
  };
  useEffect(() => {
    document.getElementById("opt" + i)?.scrollIntoView({ block: "nearest" });
  }, [i]);
  return (
    <main
      className="palette"
      onKeyDown={(e) => {
        if (e.key === "Escape") display("hide");
        if (e.key === "Tab") {
          e.preventDefault();
          category(1 - tab);
          move(0);
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          move(
            (i + (e.key === "ArrowDown" ? 1 : list.length)) % (list.length + 1),
          );
        }
        if (e.key === "Enter") {
          e.preventDefault();
          open(list[i]);
        }
      }}
    >
      <header>
        <Search />
        <input
          autoFocus
          className="grow"
          placeholder="Find a workspace, collection, website or folder"
          value={q}
          onChange={(e) => {
            type(e.target.value);
            move(0);
          }}
        />
        <kbd>Esc</kbd>
      </header>
      <h4>{tab ? "Favorites" : "Recent"} · Tab to switch</h4>
      {[...list, undefined].map((s, j) => (
        <button
          id={"opt" + j}
          key={s?.id || "capture"}
          className={j === i ? "active" : ""}
          onClick={() => open(s)}
        >
          {s ? s.icon + " " + s.name : "＋ Capture workspace"}
          <span className="grow" />
          {s && "Restore"}
          <ArrowRight />
        </button>
      ))}
    </main>
  );
}
function Current() {
  const { live, scanning } = use();
  return (
    <section className="current">
      <div className="grow">
        <header>
          <h3>Currently open</h3>
          <button disabled={scanning} title="Refresh" onClick={() => refresh()}>
            <RefreshCw className={scanning ? "spin" : ""} />
          </button>
        </header>
        <div className="stats">
          {Object.entries({
            App: "Apps",
            Tab: "Browser tabs",
            Folder: "Folders",
            Document: "Documents",
            Terminal: "Terminals",
          }).map(([k, v]) => (
            <div key={k}>
              <strong>{live.filter((x) => x.kind === k).length}</strong>
              <small>{v}</small>
            </div>
          ))}
        </div>
        <div className="row">
          <button className="primary" onClick={() => action("capture")}>
            <Plus />
            Capture workspace
          </button>
          <button onClick={() => set({ draft: create(live) })}>Review</button>
          <button title="Quick snapshot" onClick={() => snapshot()}>
            <Camera />
          </button>
        </div>
      </div>
      <Preview items={live} />
    </section>
  );
}
function App() {
  const { prefs, page, ready, notice, items, connected, size, previous } =
    use();
  const [fold, toggle] = useState(false),
    [q, type] = useState(""),
    [list, view] = useState(false),
    [sort, order] = useState("Recent");
  useEffect(() => {
    type("");
  }, [page]);
  useEffect(() => {
    if (!ready || !prefs.minutes || prefs.paused || !prefs.onboard) return;
    const timer = setInterval(() => {
      if (!get().busy) snapshot(true).catch(warn);
    }, prefs.minutes * 60000);
    return () => clearInterval(timer);
  }, [prefs, ready]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        get().page === "Home" &&
        !get().busy
      )
        refresh().catch(warn);
    }, 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => set({ notice: "" }), 8000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const home = page === "Home",
    hour = new Date().getHours();
  const source =
    home || page === "Workspaces" || q
      ? spaces()
      : items.filter((s) =>
          page === "Trash"
            ? s.trash
            : !s.trash &&
              (page === "Archive"
                ? s.archive
                : page === "Favorites"
                  ? s.favorite
                  : page === "Shared"
                    ? s.shared
                    : false),
        );
  const rows = source
    .filter((s) => match(s, q))
    .sort((a, b) =>
      sort === "Name"
        ? a.name.localeCompare(b.name)
        : sort === "Resources"
          ? b.items.length - a.items.length
          : 0,
    );
  return (
    <div
      className={
        "shell " + (fold ? "fold " : "") + (prefs.compact ? "compact" : "")
      }
      data-theme={prefs.theme}
    >
      {page === "switcher" ? (
        <Palette />
      ) : (
        <>
          <aside>
            <header>
              <img width={31} src={logo} />
              <b>ReDock</b>
            </header>
            {Object.entries(nav).map(([name, Icon]) => (
              <button
                key={name}
                className={page === name ? "active" : ""}
                title={name}
                onClick={() => action(name)}
              >
                <Icon />
                <span>{name}</span>
              </button>
            ))}
            <div className="grow" />
            <button title="Browser settings" onClick={() => action("Settings")}>
              <Globe />
              <span>
                {connected ? connected + " connected" : "Browser offline"}
              </span>
            </button>
            <small>{(size / 1048576).toFixed(2)} MB local</small>
            <button
              className="primary"
              title="Capture workspace"
              onClick={() => action("capture")}
            >
              <Plus />
              <span>Capture workspace</span>
            </button>
          </aside>
          <main>
            <header className="top">
              <button title="Toggle sidebar" onClick={() => toggle(!fold)}>
                <PanelLeft />
              </button>
              <b>{page}</b>
              <div className="grow" />
              <label>
                <Search />
                <input
                  placeholder="Search workspaces"
                  value={q}
                  onChange={(e) => type(e.target.value)}
                />
              </label>
              <kbd title="Quick switcher">
                <Command />
                {prefs.shortcuts[2] || "Off"}
              </kbd>
              <button title="Change view" onClick={() => view(!list)}>
                {list ? <LayoutGrid /> : <List />}
              </button>
            </header>
            <motion.div
              key={page}
              className="content"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {!ready ? (
                <h2>Opening your library…</h2>
              ) : (
                <>
                  {home && !q ? (
                    <>
                      <h1>
                        Good{" "}
                        {hour < 12
                          ? "morning"
                          : hour < 18
                            ? "afternoon"
                            : "evening"}
                        , {prefs.name}.
                      </h1>
                      <p>Ready to pick up where you left off?</p>
                      <Current />
                      <div className="row actions">
                        <button onClick={() => set({ draft: create() })}>
                          <Plus />
                          Empty workspace
                        </button>
                        <button onClick={importFile}>
                          <Upload />
                          Import
                        </button>
                        <button onClick={() => action("Timeline")}>
                          <History />
                          Timeline
                        </button>
                        {!!spaces().length && (
                          <button onClick={() => action("restore")}>
                            Restore last
                          </button>
                        )}
                      </div>
                      {previous && (
                        <button onClick={() => set({ plan: previous })}>
                          Return to previous workspace
                        </button>
                      )}
                    </>
                  ) : (
                    page !== "Settings" && (
                      <h1>{q ? "Search results" : page}</h1>
                    )
                  )}
                  {!q && page === "Settings" ? (
                    <Settings />
                  ) : !q && page === "Timeline" ? (
                    <Timeline />
                  ) : !q && page === "Templates" ? (
                    <Gallery />
                  ) : !q && page === "Collections" ? (
                    <Collections />
                  ) : (
                    <>
                      <header>
                        <h2>
                          {home && !q
                            ? "Recent workspaces"
                            : rows.length + " results"}
                        </h2>
                        <select
                          value={sort}
                          onChange={(e) => order(e.target.value)}
                        >
                          {["Recent", "Name", "Resources"].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </header>
                      <div className={"cards " + (list ? "list" : "")}>
                        {rows.slice(0, home && !q ? 6 : undefined).map((s) => (
                          <Card key={s.id} s={s} />
                        ))}
                      </div>
                      {!rows.length && (
                        <div className="empty">
                          <Layers />
                          <h3>
                            {q ? "No matching workspaces" : "Nothing here yet"}
                          </h3>
                          {home && (
                            <button onClick={() => action("Templates")}>
                              Browse starter templates <ArrowRight />
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </motion.div>
          </main>
        </>
      )}
      {notice && (
        <button className="notice" onClick={() => set({ notice: "" })}>
          {notice}
          <X />
        </button>
      )}
      {ready && !prefs.onboard ? <Welcome /> : <Dialogs />}
    </div>
  );
}
type Alert = { id: string; title: string; detail: string; warning: boolean };
function Feedback() {
  const [alert, show] = useState<Alert>();
  useEffect(() => {
    const receive = () => void invoke<Alert>("present").then(show);
    window.addEventListener("feedback", receive);
    receive();
    return () => window.removeEventListener("feedback", receive);
  }, []);
  useEffect(() => {
    if (!alert) return;
    const timer = setTimeout(
      () => void invoke("dismiss", { id: alert.id }),
      3200,
    );
    return () => clearTimeout(timer);
  }, [alert]);
  if (!alert) return null;
  return (
    <motion.div
      key={alert.id}
      role="status"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: [0, 1, 1, 0], y: [8, 0, 0, 4] }}
      transition={{ duration: 3.2, times: [0, 0.06, 0.94, 1] }}
      style={{
        display: "flex",
        height: "100vh",
        padding: "14px 18px",
        gap: 15,
        alignItems: "center",
        border: "1px solid #39393f",
        color: "#fafafa",
        font: '14px/1.5 "Inter Variable", system-ui',
      }}
    >
      <img src={logo} width="42" alt="ReDock" />
      <div>
        <b style={{ fontSize: 16, color: alert.warning ? "#ff8597" : "white" }}>
          {alert.title}
        </b>
        <div style={{ color: "#c0c0cb", fontSize: 13 }}>{alert.detail}</div>
      </div>
    </motion.div>
  );
}
if (isTauri() && getCurrentWindow().label === "feedback") {
  document.body.style.background = "#19191d";
  createRoot(document.getElementById("root")!).render(<Feedback />);
} else {
  window.addEventListener("unhandledrejection", (e) => warn(e.reason));
  createRoot(document.getElementById("root")!).render(
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>,
  );
  listen<string>("action", (e) => action(e.payload))
    .then(init)
    .catch((e) => {
      warn(e);
      display("home");
    });
}
