import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const dir = mkdtempSync(join(tmpdir(), "BeforeAfter-host-"));
const exe = join(dir, "beforeafter-host.exe");
copyFileSync(
  process.argv[2] ||
    "apps/desktop/src-tauri/target/release/beforeafter-host.exe",
  exe,
);
const allowed = "chrome-extension://" + "a".repeat(32) + "/";
writeFileSync(join(dir, "beforeafter-host.origin"), allowed);
function request(message, origin = allowed) {
  const body = Buffer.from(
    JSON.stringify({
      profile: "12345678-1234-1234-1234-123456789012",
      ...message,
    }),
  );
  const len = Buffer.alloc(4);
  len.writeUInt32LE(body.length);
  const result = spawnSync(exe, [origin], {
    input: Buffer.concat([len, body]),
    env: { ...process.env, LOCALAPPDATA: dir },
    timeout: 15000,
  });
  assert.equal(result.status, 0, result.stderr?.toString());
  if (!result.stdout.length) return;
  assert.equal(result.stdout.readUInt32LE(), result.stdout.length - 4);
  return JSON.parse(result.stdout.subarray(4));
}
assert.equal(request({}, "chrome-extension://invalid/"), undefined);
assert.match(request({ profile: "invalid" }).error, /profile/);
assert.match(
  request({ tabs: [{ path: "file:///C:/ignore" }], save: true }).error,
  /eligible/,
);
const { captured } = request({
  tabs: [{ path: "https://example.org/" }],
  save: true,
  name: "Test",
});
assert.ok(captured > 0);
assert.equal(request({}).captured, captured);
assert.match(
  request({ tabs: [{ path: "https://example.org/" }], save: true }).error,
  /previous/,
);
console.log(
  "Native Messaging origin, framing, URL filtering, queue and restart checks passed.",
);
