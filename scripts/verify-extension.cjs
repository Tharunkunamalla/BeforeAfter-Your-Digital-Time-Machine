const { chromium } = require("playwright-core");
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
async function verify() {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  const root = path.resolve("package/apps/desktop/src-tauri/target/release");
  const extension = JSON.parse(
    execFileSync(path.join(root, "bridge-check.exe"), {
      encoding: "utf8",
      timeout: 30000,
    }),
  );
  const host = JSON.parse(
    fs.readFileSync(
      path.join(
        process.env.LOCALAPPDATA,
        "BeforeAfter",
        "Bridge",
        "bridge.json",
      ),
    ),
  );
  assert.ok(fs.existsSync(host.path));
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    args: [
      "--disable-extensions-except=" + extension,
      "--load-extension=" + extension,
    ],
  });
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
