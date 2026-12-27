import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const manifest = JSON.parse(
  readFileSync("apps/extension/public/manifest.json", "utf8"),
);
test("Bundled extension ID matches the restricted native origin", () => {
  const key = Buffer.from(manifest.key, "base64");
  const id = createHash("sha256")
    .update(key)
    .digest("hex")
    .slice(0, 32)
    .replace(/./g, (d) => "abcdefghijklmnop"[parseInt(d, 16)]);
  const bridge = readFileSync("apps/desktop/src-tauri/src/bridge.rs", "utf8");
  assert.ok(bridge.includes("chrome-extension://" + id + "/"));
  assert.equal(manifest.incognito, "not_allowed");
  assert.ok(manifest.permissions.includes("nativeMessaging"));
});
test("Windows bundle includes host executable and unpacked extension", () => {
  const config = JSON.parse(
    readFileSync("apps/desktop/src-tauri/browser.conf.json", "utf8"),
  );
  assert.equal(
    config.bundle.resources["../../extension/dist/"],
    "BrowserExtension/",
  );
  assert.equal(
    config.bundle.resources["target/release/beforeafter-host.exe"],
    "Bridge/beforeafter-host.exe",
  );
});
