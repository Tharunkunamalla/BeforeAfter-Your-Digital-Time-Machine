// Only run on a disposable hosted Windows runner. Never register a test host on a user PC.
const { chromium } = require("playwright-core");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const path = require("node:path");
module.exports = async (page, dir) => {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  const settings = () => page.locator('aside [title="Settings"]').click();
  const home = () => page.locator('aside [title="Home"]').click();
  await settings();
  const theme = page.locator(".settings select").first();
  await theme.selectOption("light");
  assert.equal(
    await page.locator(".shell").getAttribute("data-theme"),
    "light",
  );
  await theme.selectOption("dark");
  const shortcut = page.getByLabel("Timeline shortcut");
  await shortcut.press("Control+Alt+Shift+F9");
  assert.equal(await shortcut.inputValue(), "Ctrl+Alt+Shift+F9");
  await page.getByText("Save changes", { exact: true }).click();
  await page.getByText("Preferences saved", { exact: true }).waitFor();
  await page.waitForTimeout(1000);
  assert.equal(await page.locator(".settings [role=alert]").count(), 0);
  const send = (keys) =>
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('" +
          keys +
          "')",
      ],
      { windowsHide: true },
    );
  send("^%+{F9}");
  await page.locator("h1", { hasText: "Timeline" }).waitFor();
  console.log("Theme and reassigned global timeline shortcut passed");
  await settings();
  await page.getByText("Connect Chrome", { exact: true }).click();
  const extension = await page.getByLabel("Extension folder").inputValue();
  const context = await chromium.launchPersistentContext(
    path.join(dir, "browser-test"),
    {
      channel: "chromium",
      headless: true,
      env: { ...process.env, LOCALAPPDATA: dir },
      args: [
        "--disable-extensions-except=" + extension,
        "--load-extension=" + extension,
      ],
    },
  );
  try {
    const worker =
      context.serviceWorkers()[0] ||
      (await context.waitForEvent("serviceworker", { timeout: 15000 }));
    assert.equal(
      new URL(worker.url()).hostname,
      "jjicpimohbjhjdpjjgdcjhcgjkjkomkl",
    );
    const tab = await context.newPage();
    await tab.route("https://example.org/**", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<title>BeforeAfter test</title>",
      }),
    );
    await tab.goto("https://example.org/fixture");
    await page
      .getByText(/Browser tabs · 1 connected/)
      .waitFor({ timeout: 30000 });
    await page.waitForTimeout(5000);
    await home();
    await page.getByTitle("Refresh", { exact: true }).click();
    await page.getByRole("button", {name:"Capture workspace",exact:true}).first().click();
    await page
      .getByText("https://example.org/fixture", { exact: false })
      .first()
      .waitFor();
    await page.keyboard.press("Escape");
    console.log(
      "Bundled Chromium extension, per-user registration and live capture passed",
    );
  } finally {
    await context.close();
  }
};
