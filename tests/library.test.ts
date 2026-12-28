import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  defaults,
  alternateKeys,
  sessionEnabled,
  loginSession,
  previewSite,
  upsert,
  retain,
  safe,
  tabUrl,
  compare,
  different,
  type Resource,
} from "../packages/model";
import { curate, parse, encode, decode, unpack } from "../packages/share";

test("upgrade legacy share hosts without replacing custom HTTPS sites", () => {
  for (const host of [
    "http://localhost:5173/",
    "https://beforeafter-app.pages.dev/",
    "javascript:alert(1)",
    "https://me:pw@test.example/",
  ])
    assert.equal(previewSite(host), "https://redock-app.pages.dev/");
  assert.equal(
    previewSite("https://example.org/app/?secret=hidden#old"),
    "https://example.org/app/",
  );
});

test("only a recovered shutdown snapshot is eligible for opt-in login restore", () => {
  const p = {
    ...defaults,
    startup: true,
    onShutdown: true,
    resumeAtLogin: true,
    onboard: true,
  };
  const s = {
    ...create([{ kind: "Folder", name: "QA", path: "C:\\QA" }]),
    snapshot: true,
    auto: true,
  };
  assert.equal(loginSession(p, true, [s], s.id), s);
  assert.equal(loginSession(p, false, [s], s.id), undefined);
  assert.equal(loginSession(p, true, [s]), undefined);
  for (const flag of [
    { paused: true },
    { resumeAtLogin: false },
    { onShutdown: false },
    { startup: false },
  ])
    assert.equal(loginSession({ ...p, ...flag }, true, [s], s.id), undefined);
  assert.equal(loginSession(p, true, [{ ...s, trash: true }], s.id), undefined);
});

test("session snapshots require opt-in and respect onboarding and pause", () => {
  const p = { ...defaults, onboard: true, onLock: true };
  assert.equal(sessionEnabled(p, "lock"), true);
  assert.equal(sessionEnabled(p, "shutdown"), false);
  assert.equal(sessionEnabled({ ...p, onShutdown: true }, "shutdown"), true);
  for (const event of ["lock", "shutdown"] as const) {
    assert.equal(
      sessionEnabled({ ...p, onShutdown: true, paused: true }, event),
      false,
    );
    assert.equal(
      sessionEnabled({ ...p, onShutdown: true, onboard: false }, event),
      false,
    );
  }
});

test("shortcut suggestions handle all five conflicts without changing defaults", () => {
  const suggested = alternateKeys(defaults.shortcuts, defaults.shortcuts);
  assert.deepEqual(
    suggested,
    ["S", "R", "Space", "T", "Q"].map((k) => "Ctrl+Alt+Shift+" + k),
  );
  assert.equal(defaults.shortcuts[0], "Ctrl+Alt+S");
});

test("shortcut suggestions preserve disabled and working keys and avoid duplicates", () => {
  assert.deepEqual(
    alternateKeys(["", "Ctrl+Alt+Q", "Ctrl+Alt+Shift+Q"], ["Ctrl+Alt+Q"]),
    ["", "Ctrl+Shift+Q", "Ctrl+Alt+Shift+Q"],
  );
});
const web = {
  name: "Private window",
  kind: "Tab",
  path: "https://example.com/docs?secret=abcd#personal",
};
const local = {
  name: "Private document",
  kind: "Document",
  path: "C:/Users/person/notes.pdf",
};
test("Create, rename, trash and recover by stable id", () => {
  const x = create([web]);
  let list = upsert([], x);
  list = upsert(list, { ...x, name: "New", trash: true });
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "New");
  assert.ok(list[0].trash);
  assert.equal(upsert(list, { ...list[0], trash: false })[0].trash, false);
});
test("Automatic retention protects manual and pinned snapshots", () => {
  const old = { ...create(), snapshot: true, time: 0 };
  const auto = { ...old, auto: true };
  assert.deepEqual(retain([old, auto, { ...auto, favorite: true }], defaults), [
    old,
    { ...auto, favorite: true },
  ]);
});
test("Multiple identical resources retain their counts", () => {
  assert.equal(compare([web, web], [web]).Removed.length, 1);
  assert.equal(compare([web], [web, local]).Added.length, 1);
  assert.equal(different([web], [web]), false);
});
test("Tiny layout jitter is ignored but changing monitors and ordering counts", () => {
  const layout = {
    x: 0.1,
    y: 0.2,
    w: 0.5,
    h: 0.5,
    monitor: "one",
    dpi: 96,
    state: "normal",
  };
  const row = { ...local, layout };
  assert.equal(
    different([row], [{ ...row, layout: { ...layout, x: 0.101 } }]),
    false,
  );
  assert.ok(
    different([row], [{ ...row, layout: { ...layout, monitor: "two" } }]),
  );
  assert.ok(different([web], [{ ...web, index: 2 }]));
});
test("Reject credentials, internal URLs and active content", () => {
  for (const path of [
    "javascript:alert(1)",
    "data:text/html,hi",
    "file:///C:/test",
    "chrome://settings",
    "https://u:p@example.com",
  ])
    assert.equal(safe(path), null);
});
test("Exclude domain and subdomains without substring overreach", () => {
  assert.equal(tabUrl("https://a.example.com", "example.com"), null);
  assert.equal(
    tabUrl("https://myexample.com/?access_token=a&x=y#abc", "example.com"),
    "https://myexample.com/?x=y",
  );
});
test("Portable round trip removes private metadata and launch targets", () => {
  const s = create(
    [
      web,
      local,
      { kind: "App", path: "C:/Users/person/Code.exe", name: "title" },
    ],
    "Private project",
  );
  const p = curate(s);
  assert.deepEqual(p.links, ["https://example.com/docs"]);
  assert.deepEqual(p.apps, ["Code"]);
  assert.doesNotMatch(JSON.stringify(p), /Private|abcd|person|title|exe/);
  assert.deepEqual(decode(encode(p)), p);
  assert.deepEqual(
    unpack(p).map((x) => x.kind),
    ["Tab", "Recommendation"],
  );
});
test("Strict schema rejects additional or dangerous fields and oversized files", () => {
  const p = curate(create([web]));
  for (const raw of [
    "null",
    "{",
    " ".repeat(200001),
    ...[
      { ...p, version: 2 },
      { ...p, command: "run" },
      { ...p, apps: ["C:/bad.exe"] },
      { ...p, links: ["javascript:alert(1)"] },
      { ...p, links: ["http://127.0.0.1/"] },
      { ...p, links: ["https://example.com/?token=bad"] },
    ].map((x) => JSON.stringify(x)),
  ])
    assert.throws(() => parse(raw));
  assert.throws(() => decode("#share=" + "X".repeat(7000)));
});
