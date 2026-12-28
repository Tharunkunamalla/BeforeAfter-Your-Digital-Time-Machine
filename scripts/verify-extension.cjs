const { chromium } = require("playwright-core");
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
async function verify() {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  const root = path.resolve("package/apps/desktop/src-tauri/target/release");
  execFileSync(path.join(root, "bridge-check.exe"), {
    stdio: "inherit",
    timeout: 30000,
  });
  const extension = path.join(root, "BrowserExtension");
  const file = path.join(
    process.env.LOCALAPPDATA,
    "ReDock",
    "Bridge",
    "bridge.json",
  );
  const host = JSON.parse(fs.readFileSync(file));
  assert.ok(fs.existsSync(host.path));
  const vendorKey =
    "HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\dev.redock.bridge";
  const registration = execFileSync("reg.exe", ["query", vendorKey, "/ve"], {
    encoding: "utf8",
  });
  const registeredPath = registration
    .replace(/\0/g, "")
    .split("REG_SZ")
    .pop()
    .trim();
  console.log("Registered host manifest", registeredPath);
  assert.deepEqual(JSON.parse(fs.readFileSync(registeredPath, "utf8")), host);
  console.log("Chrome native host registration passed");
  // Playwright's unbranded Chromium reads a separate registry subtree.
  execFileSync("reg.exe", [
    "add",
    vendorKey.replace("Google\\Chrome", "Chromium"),
    "/ve",
    "/t",
    "REG_SZ",
    "/d",
    file,
    "/f",
  ]);
  const profileDir = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "redock-profile-"),
  );
  const launch = () =>
    chromium.launchPersistentContext(profileDir, {
      channel: "chromium",
      headless: true,
      args: [
        "--disable-extensions-except=" + extension,
        "--load-extension=" + extension,
      ],
    });
  let context = await launch();
  try {
    const worker =
      context.serviceWorkers()[0] ||
      (await context.waitForEvent("serviceworker", { timeout: 20000 }));
    assert.equal(
      new URL(worker.url()).hostname,
      "jjicpimohbjhjdpjjgdcjhcgjkjkomkl",
    );
    const tab = await context.newPage();
    await tab.route("https://example.org/**", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<title>Capture test</title>",
      }),
    );
    await tab.goto("https://example.org/fixture");
    const popup = await context.newPage();
    await popup.goto(new URL("index.html", worker.url()).href);
    await popup.waitForTimeout(1500);
    console.log(await popup.locator("body").innerText());
    await popup.getByText("Connected to desktop").waitFor({ timeout: 8000 });
    await popup.locator("select").first().selectOption("all");
    await popup.getByText("Save tabs", { exact: true }).click();
    await popup.getByText(/Queued locally/).waitFor({ timeout: 8000 });
    await popup.getByText(/1 eligible tab captured/).waitFor({ timeout: 8000 });
    const profile = await worker.evaluate(
      async () => (await chrome.storage.local.get("profile")).profile,
    );
    await context.close();
    execFileSync(path.join(root, "bridge-check.exe"), [profile], {
      stdio: "inherit",
    });
    context = await launch();
    const restored = () =>
      context.pages().some((p) => p.url() === "https://example.org/fixture");
    for (let i = 0; i < 40 && !restored(); i++)
      await new Promise((resolve) => setTimeout(resolve, 500));
    assert.ok(restored(), "Missing saved tab after Chromium restart");
    console.log(
      "Chromium profile reconnected and restored saved tab after restart",
    );
    console.log(
      "Production browser detection, HKCU registration, native messaging and live tab capture passed",
    );
  } finally {
    await context.close();
  }
}
verify().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
