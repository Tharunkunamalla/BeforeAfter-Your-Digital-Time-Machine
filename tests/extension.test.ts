import assert from "node:assert/strict";
import test from "node:test";
import { buildSync } from "esbuild";
import { runInNewContext } from "node:vm";
import { setImmediate } from "node:timers/promises";

test("Chromium adapter filters private tabs, restores groups in order and handles a disconnect", async () => {
  const source = buildSync({
    entryPoints: ["apps/extension/background.ts"],
    write: false,
    bundle: true,
  }).outputFiles[0].text;
  const noop = { addListener() {} };
  const events = {
    onCreated: noop,
    onMoved: noop,
    onRemoved: noop,
    onUpdated: noop,
    onActivated: noop,
  };
  const opened: string[] = [],
    updates: unknown[] = [],
    messages: any[] = [];
  let reply: (value: unknown) => void,
    disconnect: () => void,
    request: (msg: unknown, from: unknown, cb: (v: any) => void) => void;
  const job = {
    id: "a",
    expires: Date.now() + 30000,
    reuse: true,
    items: [
      { path: "https://example.com/" },
      { path: "https://blocked.test/" },
      {
        path: "https://two.test/",
        index: 1,
        active: true,
        groupId: 3,
        group: "Research",
        color: "red",
      },
      { path: "https://one.test/", index: 0, pinned: true },
    ],
  };
  let fail = false;
  let tick: () => void = () => {};
  let connects = 0;
  const chrome = {
    storage: {
      local: { get: async () => ({ profile: "123" }), set: async () => {} },
    },
    alarms: { create() {}, onAlarm: noop },
    runtime: {
      onMessage: {
        addListener(fn: typeof request) {
          request = fn;
        },
      },
      connectNative: () => {
        connects++;
        return {
          onMessage: {
            addListener(fn: typeof reply) {
              reply = fn;
            },
          },
          onDisconnect: {
            addListener(fn: typeof disconnect) {
              disconnect = fn;
            },
          },
          postMessage(msg: unknown) {
            messages.push(msg);
            queueMicrotask(() =>
              fail
                ? disconnect()
                : reply({ enabled: true, domains: "blocked.test", job }),
            );
          },
        };
      },
    },
    tabs: {
      ...events,
      query: async () => [
        { url: "https://example.com/?access_token=secret", groupId: -1 },
        { url: "https://private.test/", incognito: true },
        { url: "chrome://settings/" },
        { url: "https://blocked.test/" },
      ],
      create: async ({ url }: { url: string }) => {
        opened.push(url);
        return { id: 2 };
      },
      update: async (id: number, x: object) => updates.push([id, x]),
      group: async () => 7,
    },
    windows: {
      create: async ({ url }: { url: string }) => {
        opened.push(url);
        return { id: 1, tabs: [{ id: 1 }] };
      },
    },
    tabGroups: {
      onUpdated: noop,
      update: async (id: number, x: object) => updates.push([id, x]),
    },
  };
  runInNewContext(source, {
    chrome,
    navigator: { userAgent: "Chromium" },
    URL,
    setInterval(fn: () => void) {
      tick = fn;
    },
  });
  await setImmediate();
  assert.deepEqual(
    structuredClone(messages[1].tabs).map((x: any) => x.path),
    ["https://example.com/"],
  );
  assert.deepEqual(opened, ["https://one.test/", "https://two.test/"]);
  assert.deepEqual(structuredClone(updates), [
    [1, { pinned: true }],
    [7, { title: "Research", color: "red" }],
    [2, { active: true }],
  ]);
  assert.deepEqual(structuredClone(messages.at(-1).ack), {
    id: "a",
    opened: 2,
    skipped: 1,
    failed: 1,
    failedIndices: [1],
  });
  fail = true;
  const result = await new Promise<any>((resolve) =>
    request({}, null, resolve),
  );
  assert.match(result.error, /disconnected/);
  fail = false;
  tick();
  await setImmediate();
  assert.equal(connects, 2);
  assert.equal(messages.at(-1).browser, "Chrome");
});
