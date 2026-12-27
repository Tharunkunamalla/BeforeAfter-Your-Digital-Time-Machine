// Run only in an isolated Windows smoke session, after recovering the fixture.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");

module.exports = async function hotkeys(page, pid) {
  function visibleWindows(minimize = false) {
    // WebView2's document.hidden can stay false when its parent HWND is hidden.
    return execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        `
      Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class Visibility {
  delegate bool Visitor(IntPtr h, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(Visitor callback, IntPtr data);
  [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int id);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int command);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder text, int size);
  public static void Print(int target, bool minimize) {
    EnumWindows((h, unused) => {
      int id;
      GetWindowThreadProcessId(h, out id);
      if(id==target && IsWindowVisible(h)) {
        var text=new StringBuilder(256);
        GetWindowText(h,text,256);
        if (minimize && text.ToString() == "ReDock") ShowWindow(h, 6);
        Console.WriteLine(text.ToString() + (IsIconic(h) ? " minimized" : ""));
      }
      return true;
    },IntPtr.Zero);
  }
}
'@
      [Visibility]::Print(${pid}, $${minimize})
    `,
      ],
      { windowsHide: true, encoding: "utf8" },
    )
      .trim()
      .split(/\r?\n/)
      .filter((title) => title && title !== "dev.redock.desktop-siw");
  }
  const button = (name) => page.getByRole("button", { name, exact: true });
  const settings = () => page.locator('aside [title="Settings"]').click();
  const save = async () => {
    await button("Save changes").click();
    await page.waitForTimeout(900);
    assert.deepEqual(
      await page.locator(".settings [role=alert]").allTextContents(),
      [],
    );
  };
  await settings();
  await page.waitForTimeout(800);
  if (await button("Suggest alternatives").isVisible()) {
    console.log("Detected unavailable defaults, testing alternatives");
    await button("Suggest alternatives").click();
  }
  const fields = page.locator('input[aria-label$=" shortcut"]');
  const keys = await fields.evaluateAll((inputs) =>
    inputs.map((el) => el.value),
  );
  assert.equal(keys.length, 5);
  console.log("Testing", keys.join(", "));
  // Keep unrelated windows and tabs out of the disposable snapshot.
  for (const label of ["Applications", "Browser tabs", "Explorer folders"]) {
    await page.getByRole("checkbox", { name: label, exact: true }).uncheck();
  }
  await save();
  await save();
  function press(index) {
    const key = keys[index];
    assert.match(key, /^Ctrl\+Alt\+(Shift\+)?(S|R|Space|T|Q)$/);
    const suffix = key.split("+").pop();
    const chord =
      "^%" +
      (key.includes("Shift") ? "+" : "") +
      (suffix === "Space" ? " " : suffix.toLowerCase());
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('" +
          chord +
          "')",
      ],
      { windowsHide: true },
    );
  }
  press(0);
  await page.getByText("Workspace details", { exact: true }).waitFor();
  await button("Close").click();
  press(1);
  await page.getByText("Restore Fixture workspace", { exact: true }).waitFor();
  await button("Close").click();
  press(2);
  await page.locator(".palette").waitFor();
  press(3);
  await page.getByRole("heading", { name: "Timeline", exact: true }).waitFor();
  console.log("Capture, restore preview, switcher and timeline passed");
  await page.evaluate(() =>
    window.__TAURI_INTERNALS__.invoke("display", { mode: "hide" }),
  );
  press(4);
  const popup =
    page
      .context()
      .pages()
      .find((p) => p !== page) ||
    (await page.context().waitForEvent("page", { timeout: 6000 }));
  await popup.getByText("Snapshot saved locally", { exact: true }).waitFor();
  assert.deepEqual(visibleWindows(), ["ReDock notification"]);
  await page.waitForTimeout(3500);
  assert.deepEqual(visibleWindows(), []);
  console.log("Tray snapshot and popup auto-dismiss passed");
  press(3);
  await page.waitForTimeout(500);
  assert.ok(visibleWindows().includes("ReDock"));
  assert.ok(visibleWindows(true).includes("ReDock minimized"));
  press(4);
  await page.waitForTimeout(600);
  assert.deepEqual(visibleWindows().sort(), [
    "ReDock minimized",
    "ReDock notification",
  ]);
  console.log("Snapshot notification left the main window minimized");
  press(3);
  await page.waitForTimeout(500);
  await settings();
  const alerts = page.getByLabel("Desktop notifications");
  const sounds = page.getByLabel("Confirmation sounds");
  await sounds.uncheck();
  await save();
  await button("Test feedback").click();
  await popup.getByText("ReDock preview", { exact: true }).waitFor();
  await page.waitForTimeout(3500);
  assert.deepEqual(visibleWindows(), ["ReDock"]);
  await alerts.uncheck();
  await sounds.check();
  await save();
  await button("Test feedback").click();
  await page.waitForTimeout(400);
  assert.deepEqual(visibleWindows(), ["ReDock"]);
  await sounds.uncheck();
  await save();
  assert.equal(await button("Test feedback").isDisabled(), true);
  await page.waitForTimeout(3500);
  press(4);
  await page.waitForTimeout(1800);
  assert.deepEqual(visibleWindows(), ["ReDock"]);
  console.log("Silent preview and disabled feedback passed");
};
