import { create as store } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import {
  create,
  defaults,
  sessionEnabled,
  loginSession,
  previewSite,
  retain,
  different,
  upsert,
  tabUrl,
  type Space,
  type Library,
  type Resource,
  type Prefs,
} from "../../packages/model";
export const call = <T = any>(op: string, args: unknown = null) =>
  invoke<T>("native", { op, args });
export const display = (mode: string) => invoke("display", { mode });
type Result = { item: Resource; text: string; failed: boolean };
type State = Library & {
  updateStatus: string;
  updateVersion?: string;
  checking: boolean;
  icons: Record<string, string>;
  live: Resource[];
  connected: number;
  profiles: { browser: string; count: number }[];
  size: number;
  notice: string;
  page: string;
  draft?: Space;
  share?: Space;
  plan?: Space;
  results?: Result[];
  busy: boolean;
  ready: boolean;
  previous?: Space;
  scanning: boolean;
  conflicts: string[];
};
export const use = store<State>(() => ({
  updateStatus: "",
  checking: false,
  items: [],
  prefs: defaults,
  collections: [],
  icons: {},
  live: [],
  connected: 0,
  profiles: [],
  size: 0,
  notice: "",
  page: "Home",
  ready: false,
  busy: false,
  scanning: false,
  conflicts: [],
}));
export const get = use.getState,
  set = use.setState;
export function warn(e: unknown) {
  set({ notice: String(e) });
}
export function feedback(
  title: string,
  detail: string,
  warning = false,
  prefs = get().prefs,
) {
  if (!prefs.notifications && !prefs.sounds) return;
  void invoke("notify", {
    popup: prefs.notifications,
    sound: prefs.sounds,
    message: { id: crypto.randomUUID(), title, detail, warning },
  }).catch(() => warn(title + " · " + detail));
}
export function summary(items: Resource[]) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const kind = item.kind === "Terminal" ? "App" : item.kind;
    counts.set(kind, (counts.get(kind) || 0) + 1);
  }
  return (
    [...counts]
      .map(([k, n]) => n + " " + k.toLowerCase() + (n === 1 ? "" : "s"))
      .join(" · ") || "Empty workspace"
  );
}
let writes = Promise.resolve();
export function save(data: Partial<Library>, consumed: string[] = []) {
  set(data);
  const { items, prefs, collections } = get();
  const next = writes.then(() =>
    call("save", { data: { items, prefs, collections }, consumed }),
  );
  writes = next.catch(warn);
  return next;
}
export function update(s: Space) {
  return save({ items: upsert(get().items, s) });
}
export async function configure(p: Prefs) {
  const bad = await invoke<string[]>("configure", {
    shortcuts: p.shortcuts,
    tray: p.tray,
  });
  set({ conflicts: bad });
  if (bad.length) {
    warn("Unavailable shortcuts · " + bad.join(", "));
    feedback(
      "Shortcut unavailable",
      "Open Settings to retry or change keys",
      true,
    );
  }
}
export async function checkUpdates() {
  if (get().checking || get().updateVersion) return;
  set({ checking: true, updateStatus: "Checking for updates…" });
  try {
    const version = await invoke<string | null>("check_update");
    set({
      updateVersion: version || undefined,
      updateStatus: version
        ? "ReDock " + version + " is ready"
        : "You’re up to date",
    });
    if (version) {
      warn("Update ready · Open Settings to install ReDock " + version);
      feedback("Update ready", "Open Settings to install ReDock " + version);
    }
  } catch {
    set({
      updateStatus: "Couldn’t check or verify the update. Try again later.",
    });
  } finally {
    set({ checking: false });
  }
}

export async function installUpdate() {
  if (get().busy || get().draft || get().checking) return;
  if (
    !confirm(
      "Save changes first. Close ReDock and install the verified update now?",
    )
  )
    return;
  set({ checking: true });
  try {
    await writes;
    await invoke("install_update");
  } catch {
    set({
      updateVersion: undefined,
      updateStatus: "Installation failed. Check for updates again.",
    });
  } finally {
    set({ checking: false });
  }
}

export async function init() {
  try {
    const data = await call<Library & { recoveredId?: string }>("load");
    set({
      items: data?.items ?? [],
      collections: data?.collections ?? [],
      prefs: {
        ...defaults,
        ...data?.prefs,
        site: previewSite(data?.prefs?.site),
      },
      ready: true,
    });
    const p = get().prefs;
    const login = await call<boolean>("login");
    if (!p.onboard || !p.minimized || !login) await display("home");
    const error = await call<string | null>("sessionError");
    if (error) warn(error);
    if (p.startup) void call("startup", true).catch(warn);
    if (p.autoUpdates) void checkUpdates();
    setInterval(
      () => {
        if (get().prefs.autoUpdates) void checkUpdates();
      },
      12 * 60 * 60 * 1000,
    );
    setInterval(() => {
      if (
        sessionEnabled(get().prefs, "shutdown") &&
        !get().busy &&
        !get().scanning
      )
        void refresh().catch(warn);
    }, 30000);
    const kept = retain(get().items, p);
    if (kept.length !== get().items.length) await save({ items: kept });
    await configure(get().prefs);
    const previous = loginSession(p, login, kept, data?.recoveredId);
    if (previous) await restore(previous, previous.items, "Merge");
    await refresh();
  } catch (e) {
    warn(e);
  } finally {
    if (!get().ready) await display("home");
  }
}
type Profile = {
  browser?: string;
  seen: number;
  captured: number;
  tabs?: Resource[];
  pending?: { id: string; name: string; tabs: Resource[] };
  ack?: {
    id: string;
    opened: number;
    failed: number;
    skipped: number;
    failedIndices?: number[];
  };
};
export async function browsers() {
  const { profiles, size } = await call<{
    profiles: Record<string, Profile>;
    size: number;
  }>("browser");
  const online = Object.values(profiles).filter(
    (p) => Date.now() - p.seen < 20000,
  );
  set({
    size,
    connected: online.length,
    profiles: online.map((p) => ({
      browser: p.browser || p.tabs?.[0]?.browser || "Chromium",
      count:
        p.tabs?.filter((t) => tabUrl(t.path, get().prefs.domains)).length || 0,
    })),
  });
  let items = get().items;
  const consumed: string[] = [];
  for (const [key, p] of Object.entries(profiles)) {
    const job = p.pending;
    if (!job) continue;
    const existing = items.find((x) => x.id === job.id && !x.trash);
    const row = existing || create([], job.name || "Browser session");
    items = upsert(items, {
      ...row,
      time: Date.now(),
      items: [...row.items, ...job.tabs],
    });
    consumed.push(key);
  }
  if (consumed.length) await save({ items }, consumed);
  return online.flatMap((p) => p.tabs || []);
}
let scanning: Promise<Resource[]> | undefined;
export function refresh() {
  if (scanning) return scanning;
  set({ scanning: true });
  scanning = Promise.all([
    call<Resource[]>("scan", { folders: get().prefs.folders }),
    browsers(),
  ])
    .then(async ([rows, tabs]) => {
      const p = get().prefs;
      const exclude = p.exclude
        .toLowerCase()
        .split(",")
        .map((s) => s.trim().replace(/\.exe$/, ""))
        .filter(Boolean);
      const live = rows
        .filter(
          (x) =>
            (x.kind === "Folder" ? p.folders : p.apps) &&
            !exclude.includes(x.name.toLowerCase()) &&
            !exclude.includes(
              x.path
                .split("\\")
                .pop()!
                .toLowerCase()
                .replace(/\.exe$/, ""),
            ),
        )
        .map(({ pid, hwnd, ...x }): Resource => ({
          ...x,
          title: p.titles ? x.title : undefined,
          layout: p.layout ? x.layout : undefined,
        }));
      if (p.browser)
        for (const t of tabs) {
          const path = tabUrl(t.path, p.domains);
          if (path)
            live.push({
              ...t,
              path,
              name: p.titles ? t.name : new URL(path).hostname,
            });
        }
      set({ live });
      if (sessionEnabled(p, "shutdown")) {
        await call(
          "checkpoint",
          live.length
            ? {
                ...create(live, "Before shutdown"),
                auto: true,
                snapshot: true,
              }
            : null,
        );
      }
      const paths = [
        ...new Set(
          [
            ...live,
            ...get()
              .items.slice(0, 6)
              .flatMap((s) => s.items),
          ]
            .filter(
              (x) =>
                ["Terminal", "App"].includes(x.kind) &&
                !(x.path in get().icons),
            )
            .map((x) => x.path),
        ),
      ].slice(0, 32);
      if (paths.length) {
        set({
          icons: {
            ...get().icons,
            ...Object.fromEntries(paths.map((p) => [p, ""])),
          },
        });
        void call<Record<string, string>>("icons", paths)
          .then((icons) => set({ icons: { ...get().icons, ...icons } }))
          .catch(() => {});
      }
      return live;
    })
    .finally(() => {
      scanning = undefined;
      set({ scanning: false });
    });
  return scanning;
}
export async function snapshot(auto = false, focus = false) {
  const items = await refresh(),
    { prefs, items: list } = get();
  const last = list
    .filter((s) => s.auto && !s.trash)
    .sort((a, b) => b.time - a.time)[0];
  if (auto && (!items.length || (last && !different(last.items, items)))) {
    const kept = retain(list, prefs);
    if (kept.length !== list.length) await save({ items: kept });
    return;
  }
  const row = {
    ...create(
      items,
      focus ? "Before focus" : auto ? "Automatic snapshot" : "Quick snapshot",
    ),
    snapshot: true,
    auto,
    focus,
  };
  await save({ items: retain(upsert(list, row), prefs) });
  if (focus) set({ previous: row });
  if (!auto && !focus) feedback("Snapshot saved locally", summary(items));
}
export const spaces = () =>
  get()
    .items.filter((x) => !x.snapshot && !x.archive && !x.trash)
    .sort((a, b) => (b.restored || b.time) - (a.restored || a.time));
export async function action(id: string) {
  if (!get().ready) return;
  if (id === "lock") {
    if (!sessionEnabled(get().prefs, "lock")) return;
    const items = await refresh();
    if (!items.length || !sessionEnabled(get().prefs, "lock")) return;
    const row = {
      ...create(items, "Windows locked"),
      auto: true,
      snapshot: true,
    };
    await save({ items: retain(upsert(get().items, row), get().prefs) });
    return;
  }
  if (id === "pause") {
    const prefs = { ...get().prefs, paused: !get().prefs.paused };
    await save({ prefs });
    await call("checkpoint", null);
    if (sessionEnabled(prefs, "shutdown")) await refresh();
    warn(prefs.paused ? "Snapshots paused" : "Snapshots resumed");
    return;
  }
  if (id === "snapshot") {
    try {
      await snapshot();
    } catch (error) {
      warn(error);
      feedback("Snapshot failed", "Open ReDock to check the error", true);
    }
    return;
  }
  if (get().busy) return;
  set({
    page: id === "restore" || id === "capture" ? "Home" : id,
    draft: undefined,
    share: undefined,
    plan: undefined,
    results: undefined,
  });
  if (id === "capture") set({ draft: create(await refresh()) });
  if (id === "restore") {
    if (spaces()[0]) set({ plan: spaces()[0] });
    else {
      warn("No workspace to restore yet");
      feedback("Nothing to restore", "Capture a workspace first", true);
    }
  }
}
let cancelled = false;
export function cancel() {
  cancelled = true;
}
const wait = (n: number) => new Promise((r) => setTimeout(r, n));
async function tabJob(profile: string, items: Resource[], reuse: boolean) {
  if (!get().prefs.browser)
    throw Error("Enable browser tabs in Settings before retrying");
  const browser = items[0].browser;
  const current = async () =>
    (await call("browser")).profiles["browser-" + profile] as
      Profile | undefined;
  if (browser) {
    const launched = await call<boolean>("openBrowser", browser);
    const began = Date.now();
    while (true) {
      const state = await current();
      if (
        state &&
        Date.now() - state.seen < 20000 &&
        (!launched || state.seen >= began - 1000)
      )
        break;
      if (cancelled || Date.now() - began > 25000)
        throw Error(
          "Open the original " +
            browser +
            " profile with ReDock enabled, then retry",
        );
      await wait(750);
    }
  }
  if (cancelled) throw Error("Cancelled");
  const id = crypto.randomUUID();
  await call("queue", {
    profile,
    id,
    items,
    reuse,
    expires: Date.now() + 15000,
  });
  for (let i = 0; i < 20; i++) {
    await wait(800);
    const r = (await current())?.ack;
    if (r?.id === id) return r;
  }
  throw Error("Browser did not confirm · check tabs before retrying");
}
export async function restore(space: Space, items: Resource[], mode: string) {
  if (get().busy) return;
  cancelled = false;
  set({ busy: true, plan: undefined, results: [] });
  const used: number[] = [],
    done = new Set<string>(),
    { prefs } = get();
  const report = (item: Resource, text: string, failed = false) =>
    set((s) => ({ results: [...(s.results || []), { item, text, failed }] }));
  try {
    if (mode === "Switch") {
      await snapshot(false, true);
      await call(
        "minimize",
        items.map((x) => x.path),
      );
    }
    for (const item of items) {
      if (cancelled) break;
      try {
        if (item.kind === "Recommendation" || item.kind === "Unavailable")
          throw Error("Needs manual association");
        if (item.kind === "Tab" && item.profile) {
          if (done.has(item.profile)) continue;
          done.add(item.profile);
          const group = items.filter(
            (x) => x.kind === "Tab" && x.profile === item.profile,
          );
          try {
            const r = await tabJob(item.profile, group, prefs.reuse);
            if (r.failed) {
              const indices = new Set(r.failedIndices);
              const precise =
                indices.size === r.failed &&
                [...indices].every(
                  (i) => Number.isInteger(i) && i >= 0 && i < group.length,
                );
              group.forEach((tab, i) => {
                if (!precise || indices.has(i))
                  report(
                    tab,
                    precise
                      ? "Tab or group could not be restored"
                      : "Unconfirmed · check open tabs before retrying",
                    true,
                  );
                else report(tab, "Restored or already open");
              });
              continue;
            }
            report(
              { ...item, name: group.length + " browser tabs" },
              r.opened +
                " created · " +
                r.skipped +
                " existing · " +
                r.failed +
                " failed",
              !!r.failed,
            );
          } catch (e) {
            group.forEach((x) => report(x, String(e), true));
          }
          continue;
        }
        const r = await call("restore", {
          item: { ...item, layout: prefs.position ? item.layout : null },
          used,
          reuse: prefs.reuse,
        });
        if (r.id) used.push(r.id);
        report(item, r.status || r);
      } catch (e) {
        report(item, String(e), true);
      }
    }
    const failed = get().results?.some((r) => r.failed);
    const original = get().items.find((s) => s.id === space.id);
    if (original && get().results?.some((r) => !r.failed))
      await update({ ...original, restored: Date.now() });
    feedback(
      cancelled
        ? "Restore cancelled"
        : failed
          ? "Restore needs attention"
          : "Restore finished",
      cancelled || failed ? "See the restore report in ReDock" : summary(items),
      !!failed || cancelled,
    );
  } catch (error) {
    feedback("Restore interrupted", "Check the report before retrying", true);
    throw error;
  } finally {
    set({ busy: false });
    void refresh().catch(warn);
  }
}
