export type Layout = {
  x: number;
  y: number;
  w: number;
  h: number;
  state: string;
  monitor: string;
  dpi: number;
};
export type Resource = {
  kind: string;
  name: string;
  path: string;
  title?: string;
  layout?: Layout;
  directory?: string;
  profile?: string;
  window?: number;
  index?: number;
  active?: boolean;
  pinned?: boolean;
  group?: string;
  groupId?: number;
  color?: string;
  browser?: string;
  hwnd?: number;
  pid?: number;
};
export type Space = {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  tags: string;
  collection: string;
  items: Resource[];
  time: number;
  restored?: number;
  favorite?: boolean;
  trash?: boolean;
  archive?: boolean;
  shared?: boolean;
  snapshot?: boolean;
  auto?: boolean;
  focus?: boolean;
};
export function create(items: Resource[] = [], name = ""): Space {
  return {
    id: crypto.randomUUID(),
    name:
      name ||
      (items.some((i) => /code/i.test(i.name))
        ? "Development session"
        : items.some((i) => i.kind === "Tab")
          ? "Research session"
          : "My workspace"),
    description: "",
    color: "#ed2347",
    icon: "◫",
    tags: "",
    collection: "",
    time: Date.now(),
    items,
  };
}
export const defaults = {
  theme: "dark",
  name: "Tharun",
  apps: true,
  folders: true,
  browser: true,
  layout: true,
  titles: false,
  exclude: "",
  domains: "",
  reuse: true,
  position: true,
  minutes: 0,
  days: 7,
  limit: 100,
  paused: false,
  tray: true,
  startup: false,
  resumeAtLogin: false,
  minimized: false,
  autoUpdates: true,
  onLock: false,
  onShutdown: false,
  notifications: true,
  sounds: true,
  compact: false,
  mode: "Merge",
  shortcuts: [
    "Ctrl+Alt+S",
    "Ctrl+Alt+R",
    "Ctrl+Alt+Space",
    "Ctrl+Alt+T",
    "Ctrl+Alt+Q",
  ],
  onboard: false,
  site: "https://redock-app.pages.dev/",
};
export type Prefs = typeof defaults;
export function previewSite(value?: string) {
  const url = safe(value?.trim() || "");
  if (
    !url ||
    url.protocol !== "https:" ||
    /^(localhost|127\..*|\[::1\]|beforeafter-(app|dis)\.pages\.dev)$/.test(
      url.hostname,
    )
  )
    return defaults.site;
  url.search = "";
  url.hash = "";
  return url.href;
}
export function loginSession(
  p: Prefs,
  login: boolean,
  items: Space[],
  recoveredId?: string,
) {
  if (
    !login ||
    !p.startup ||
    !p.resumeAtLogin ||
    !sessionEnabled(p, "shutdown") ||
    !recoveredId
  )
    return;
  return items.find(
    (s) =>
      s.id === recoveredId &&
      s.auto &&
      s.snapshot &&
      !s.trash &&
      !s.archive &&
      s.items.length,
  );
}
export function sessionEnabled(p: Prefs, event: "lock" | "shutdown") {
  return p.onboard && !p.paused && (event === "lock" ? p.onLock : p.onShutdown);
}
export function alternateKeys(keys: string[], unavailable: string[]) {
  const used = new Set([...keys, ...unavailable]);
  return keys.map((key) => {
    if (!key || !unavailable.includes(key)) return key;
    const suffix = key.split("+").pop();
    const next = ["Ctrl+Alt+Shift+", "Ctrl+Shift+", "Alt+Shift+"]
      .map((prefix) => prefix + suffix)
      .find((candidate) => !used.has(candidate));
    if (!next) return key;
    used.add(next);
    return next;
  });
}
export type Library = {
  items: Space[];
  prefs: Prefs;
  collections: { name: string; icon: string; color: string }[];
};
export function upsert(list: Space[], s: Space) {
  return [s, ...list.filter((x) => x.id !== s.id)];
}
export function retain(list: Space[], p: Prefs, now = Date.now()) {
  let bytes = 0;
  return [...list]
    .sort((a, b) => b.time - a.time)
    .filter(
      (x) =>
        !x.auto ||
        x.favorite ||
        x.trash ||
        (now - x.time < p.days * 86400000 &&
          (bytes += new TextEncoder().encode(JSON.stringify(x)).length) <=
            p.limit * 1048576),
    );
}
export const identity = (x: Resource) =>
  [
    x.kind,
    x.profile || "",
    x.kind === "Tab" ? x.path : x.path.toLowerCase(),
  ].join("|");
function signature(x: Resource) {
  const l = x.layout;
  return JSON.stringify([
    x.index,
    x.group,
    x.pinned,
    x.active,
    x.directory,
    l && [
      l.monitor,
      l.state,
      ...[l.x, l.y, l.w, l.h].map((n) => Math.round(n * 20)),
    ],
  ]);
}
export function compare(a: Resource[], b: Resource[]) {
  const old = [...a],
    added: Resource[] = [],
    changed: Resource[] = [];
  for (const x of b) {
    const i = old.findIndex((y) => identity(y) === identity(x));
    if (i < 0) added.push(x);
    else if (signature(old.splice(i, 1)[0]) !== signature(x)) changed.push(x);
  }
  return { Added: added, Removed: old, Changed: changed };
}
export const different = (a: Resource[], b: Resource[]) =>
  Object.values(compare(a, b)).some((l) => l.length);
export function safe(raw: string) {
  try {
    const u = new URL(raw);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password
      ? u
      : null;
  } catch {
    return null;
  }
}
export function tabUrl(raw: string, domains: string) {
  const u = safe(raw);
  if (
    !u ||
    domains
      .toLowerCase()
      .split(/[,\s]+/)
      .some((d) => d && (u.hostname === d || u.hostname.endsWith("." + d)))
  )
    return null;
  u.hash = "";
  for (const key of [...u.searchParams.keys()])
    if (
      /token|auth|key|pass|code|session|secret|signature|jwt|ticket/i.test(key)
    )
      u.searchParams.delete(key);
  return u.href;
}
export const templates: Record<string, string[]> = {
  "Web development": ["react.dev", "developer.mozilla.org", "vite.dev"],
  "Java interviews": ["dev.java", "leetcode.com", "www.hackerrank.com"],
  "Machine learning": ["pytorch.org", "arxiv.org", "scikit-learn.org"],
  "Study session": ["scholar.google.com", "www.khanacademy.org"],
  "UI design": ["www.figma.com", "fonts.google.com"],
  "Content creation": ["studio.youtube.com", "www.canva.com"],
  "Competitive programming": ["codeforces.com", "atcoder.jp"],
  "Job applications": ["www.linkedin.com", "www.indeed.com"],
};
