import { safe, tabUrl, type Resource } from "../../packages/model";
type Job = { id: string; expires: number; items: Resource[]; reuse: boolean };
type Reply = {
  enabled: boolean;
  domains: string;
  captured?: number;
  job?: Job;
  error?: string;
  workspaces: { id: string; name: string }[];
};
let port: chrome.runtime.Port | undefined;
const browser = /Edg\//.test(navigator.userAgent)
  ? "Edge"
  : "brave" in navigator
    ? "Brave"
    : "Chrome";
let identity: Promise<string> | undefined;
async function profileId() {
  const stored = (await chrome.storage.local.get("profile")).profile as string;
  if (stored) return stored;
  const id = crypto.randomUUID();
  await chrome.storage.local.set({ profile: id });
  return id;
}
let profile = "",
  busy = "",
  dirty = true;
let pending: { resolve: (r: Reply) => void; reject: (e: Error) => void }[] = [];
async function send(message: object): Promise<Reply> {
  if (!profile) {
    profile = await (identity ??= profileId().finally(() => {
      identity = undefined;
    }));
  }
  if (!port) {
    port = chrome.runtime.connectNative("dev.redock.bridge");
    port.onMessage.addListener((r: Reply) => {
      const p = pending.shift();
      if (r.error) p?.reject(Error(r.error));
      else p?.resolve(r);
    });
    port.onDisconnect.addListener(() => {
      const e = Error(chrome.runtime.lastError?.message || "Host disconnected");
      port = undefined;
      dirty = true;
      pending.splice(0).forEach((p) => p.reject(e));
    });
  }
  return new Promise((resolve, reject) => {
    pending.push({ resolve, reject });
    try {
      port!.postMessage({ ...message, profile, browser });
    } catch (error) {
      pending.pop();
      reject(error as Error);
    }
  });
}
async function capture(scope: string, domains: string) {
  const rows: Resource[] = [];
  const tabs = await chrome.tabs.query({
    windowType: "normal",
    ...(scope === "all" ? {} : { lastFocusedWindow: true }),
    ...(scope === "selected" ? { highlighted: true } : {}),
  });
  for (const t of tabs) {
    if (t.incognito || !t.url) continue;
    const path = tabUrl(t.url, domains || "");
    if (!path) continue;
    const group =
      t.groupId >= 0
        ? await chrome.tabGroups.get(t.groupId).catch(() => null)
        : null;
    rows.push({
      kind: "Tab",
      path,
      name: t.title || new URL(path).hostname,
      window: t.windowId,
      index: t.index,
      active: t.active,
      pinned: t.pinned,
      groupId: t.groupId,
      group: group?.title,
      color: group?.color,
      browser,
    });
  }
  return rows;
}
async function restore(job: Job, domains: string) {
  if (busy || job.expires < Date.now()) return;
  busy = job.id;
  const failedIndices: number[] = [];
  const failure = (item: Resource) => {
    const index = job.items.indexOf(item);
    if (!failedIndices.includes(index)) failedIndices.push(index);
  };
  let opened = 0,
    skipped = 0,
    failed = 0;
  try {
    const seen = new Set((await capture("all", domains)).map((x) => x.path));
    const windows = new Map<number, Resource[]>();
    for (const t of job.items) {
      if (!safe(t.path) || !tabUrl(t.path, domains || "")) {
        failure(t);
        continue;
      }
      if (job.reuse && seen.has(t.path)) {
        skipped++;
        continue;
      }
      seen.add(t.path);
      const id = t.window || 0;
      windows.set(id, [...(windows.get(id) || []), t]);
    }
    for (const list of windows.values()) {
      const groups = new Map<number, number>();
      let win: number | undefined, active: number | undefined;
      for (const t of list.sort((a, b) => a.index! - b.index!)) {
        try {
          let tab: chrome.tabs.Tab | undefined;
          if (win === undefined) {
            const w = await chrome.windows.create({ url: t.path });
            if (!w) throw Error("Browser window unavailable");
            win = w.id;
            tab = w.tabs?.[0];
          } else
            tab = await chrome.tabs.create({
              windowId: win,
              url: t.path,
              active: false,
            });
          if (!tab?.id) throw Error("Missing tab");
          if (t.active) active = tab.id;
          if (t.pinned) await chrome.tabs.update(tab.id, { pinned: true });
          else if (t.groupId !== undefined && t.groupId >= 0) {
            const groupId = groups.get(t.groupId);
            const id = await chrome.tabs.group({
              tabIds: tab.id,
              ...(groupId === undefined
                ? { createProperties: { windowId: win } }
                : { groupId }),
            });
            groups.set(t.groupId, id);
            await chrome.tabGroups.update(id, {
              title: t.group,
              color: t.color as chrome.tabGroups.Color,
            });
          }
          opened++;
        } catch {
          failure(t);
        }
      }
      if (active)
        await chrome.tabs.update(active, { active: true }).catch(() => {
          const item = list.find((t) => t.active);
          if (item) failure(item);
        });
    }
    failed = failedIndices.length;
    await send({ ack: { id: job.id, opened, skipped, failed, failedIndices } });
  } finally {
    busy = "";
    dirty = true;
  }
}
let running = false,
  lastDomains = "";
async function sync() {
  if (running) return;
  running = true;
  try {
    const r = await send({});
    if (!r.enabled) dirty = true;
    if (r.enabled && (dirty || lastDomains !== r.domains)) {
      dirty = false;
      lastDomains = r.domains;
      await send({ tabs: await capture("all", r.domains) });
    }
    if (r.job && r.enabled) await restore(r.job, r.domains);
  } catch {
    dirty = true;
  } finally {
    running = false;
  }
}
chrome.runtime.onMessage.addListener((msg, _, respond) => {
  (async () => {
    const r = await send({});
    if (!msg.save) return r;
    if (!r.enabled) throw Error("Enable browser capture in ReDock");
    const tabs = await capture(msg.scope, r.domains);
    const saved = await send({ save: true, id: msg.id, name: msg.name, tabs });
    dirty = true;
    return saved;
  })().then(respond, (e) => respond({ error: String(e) }));
  return true;
});
function changed() {
  dirty = true;
}
chrome.tabs.onCreated.addListener(changed);
chrome.tabs.onRemoved.addListener(changed);
chrome.tabs.onUpdated.addListener(changed);
chrome.tabs.onMoved.addListener(changed);
chrome.tabs.onActivated.addListener(changed);
chrome.tabGroups.onUpdated.addListener(changed);
chrome.alarms.create("wake", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(sync);
chrome.runtime.onStartup?.addListener(sync);
// Retry while the worker is awake. The alarm also wakes suspended workers.
setInterval(() => void sync(), 3000);
void sync();
