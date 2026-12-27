/* Run in an isolated Windows test session with playwright-core installed.
   Only the test fixture is selected for capture and restoration. */
const { chromium } = require("playwright-core");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { setTimeout: wait } = require("node:timers/promises");
const assert = require("node:assert/strict");
const dir = fs.mkdtempSync(path.join(tmpdir(), "ReDock-smoke-"));
const fixture = path.join(dir, "ReDockFixture.exe");
const stop = path.join(dir, "close-fixture");
const exe = path.resolve(
  process.argv[2] || "apps/desktop/src-tauri/target/release/redock.exe",
);
const launch = { cwd: dir, windowsHide: true, stdio: "ignore" };
execFileSync(
  path.join(
    process.env.SystemRoot,
    "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
  ),
  [
    "/nologo",
    "/target:winexe",
    "/out:" + fixture,
    path.resolve(__dirname, "../tests/ReDockFixture.cs"),
  ],
  { windowsHide: true },
);
async function check() {
  const fixtureProcess = spawn(fixture, [], { ...launch, windowsHide: false });
  await wait(1200);
  let page, app, browser;
  async function start() {
    const profile = fs.mkdtempSync(path.join(dir, "view-"));
    const hosted = process.env.GITHUB_ACTIONS === "true";
    app = spawn(exe, [], {
      ...launch,
      stdio: hosted ? "inherit" : "ignore",
      env: {
        ...process.env,
        LOCALAPPDATA: dir,
        WEBVIEW2_USER_DATA_FOLDER: profile,
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
          "--remote-debugging-port=" +
          (hosted ? 9355 : 0) +
          " --remote-debugging-address=127.0.0.1",
      },
    });
    const file = path.join(profile, "EBWebView", "DevToolsActivePort");
    browser = undefined;
    for (let i = 0; i < 100; i++) {
      await wait(350);
      if (app.exitCode !== null)
        throw Error("Desktop exited before WebView startup: " + app.exitCode);
      if (!hosted && !fs.existsSync(file)) continue;
      const port = hosted
        ? 9355
        : Number(fs.readFileSync(file, "utf8").split("\n")[0]);
      try {
        const url = "http://127.0.0.1:" + port;
        const response = await fetch(url + "/json/list");
        if (!(await response.json()).some((tab) => tab.type === "page"))
          continue;
        browser = await chromium.connectOverCDP(url);
        break;
      } catch (err) {
        if (i === 99) console.log(err.message);
      }
    }
    if (!browser)
      throw Error(
        "WebView connection timed out. Profile entries: " +
          fs.readdirSync(profile).join(","),
      );
    const context = browser.contexts()[0];
    page = context.pages()[0] || (await context.waitForEvent("page"));
    page.setDefaultTimeout(15000);
    await page.waitForURL(/tauri\.localhost/);
  }
  async function quit() {
    if (page && !page.isClosed())
      await page
        .evaluate(() =>
          window.__TAURI_INTERNALS__.invoke("display", { mode: "quit" }),
        )
        .catch(() => {});
    if (browser) await browser.close().catch(() => {});
    for (let i = 0; i < 20 && app?.exitCode === null; i++) await wait(100);
    if (app?.exitCode === null) app.kill();
  }
  const button = (name) => page.getByRole("button", { name, exact: true });
  try {
    await start();
    await button("Skip setup").click();
    if (
      process.env.GITHUB_ACTIONS === "true" &&
      process.env.BA_BROWSER_TEST === "1"
    ) {
      await require("./browser-smoke.cjs")(page, dir);
    }
    await button("Capture workspace").first().click();
    await button("None").click();
    await page
      .getByLabel("Include ReDockFixture", { exact: true })
      .check();
    await page
      .getByPlaceholder("Name", { exact: true })
      .fill("Fixture workspace");
    await button("Save workspace").click();
    await button("Restore").waitFor();
    console.log("Fixture captured and persisted");
    fs.writeFileSync(stop, "");
    await wait(1000);
    assert.notEqual(fixtureProcess.exitCode, null);
    fs.unlinkSync(stop);
    await quit();
    await start();
    await button("Restore").click();
    await button("Restore 1 items").click();
    await page.getByText("New window found", { exact: true }).waitFor();
    console.log("Restart and new window verified");
    await button("Finish").click();
    await button("Restore").click();
    await button("Restore 1 items").click();
    await page.getByText("Existing window found", { exact: true }).waitFor();
    console.log("Duplicate prevention verified");
    await button("Finish").click();
    fs.writeFileSync(stop, "");
    await wait(1800);
    fs.renameSync(fixture, path.join(dir, "relocated-fixture.exe"));
    await button("Restore").click();
    await button("Restore 1 items").click();
    await page
      .getByText("Missing or non-local target", { exact: true })
      .waitFor();
    await button("Finish").click();
    console.log("Missing application correctly reported");
    await button("More actions").click();
    await button("Move to trash").click();
    await button("Trash").click();
    await button("Recover").click();
    await button("Home").click();
    await button("Restore").waitFor();
    console.log("Trash and recovery verified");
    if (process.env.REDOCK_TEST_HOTKEYS === "1") {
      await require("./hotkey-smoke.cjs")(page, app.pid);
      await quit();
      await start();
      await page.locator('aside [title="Settings"]').click();
      for (const label of ["Desktop notifications", "Confirmation sounds"]) {
        assert.equal(await page.getByLabel(label).isChecked(), false);
      }
      console.log("Feedback settings persisted after restart");
    }
  } finally {
    fs.writeFileSync(stop, "");
    await quit();
  }
}
check().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
