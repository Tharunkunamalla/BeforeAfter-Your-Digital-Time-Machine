import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
function Popup() {
  const [status, set] = useState("Connecting…"),
    [list, options] = useState<{ id: string; name: string }[]>([]),
    [scope, choose] = useState("current"),
    [id, target] = useState(""),
    [name, edit] = useState("Browser session"),
    [time, stamp] = useState(0);
  const [count, setCount] = useState<number>();
  async function connect(save = false) {
    try {
      const r = await chrome.runtime.sendMessage({ save, scope, id, name });
      if (r.error) throw Error(r.error);
      set(
        save
          ? "Queued locally · open ReDock to finish saving"
          : r.enabled
            ? "Connected to desktop"
            : "Browser capture disabled",
      );
      options(r.workspaces);
      stamp(r.captured);
      setCount(r.count);
    } catch (e) {
      setCount(undefined);
      set(String(e));
    }
  }
  useEffect(() => {
    void connect();
  }, []);
  return (
    <main>
      <header>
        <img width="32" src="icon.png" />
        ReDock
      </header>
      <small>{status}</small>
      {count !== undefined && (
        <small>
          {count} eligible {count === 1 ? "tab" : "tabs"} captured
        </small>
      )}
      <h2>Save browser tabs</h2>
      <select
        aria-label="Tabs"
        value={scope}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="current">Current window</option>
        <option value="all">All windows</option>
        <option value="selected">Selected tabs</option>
      </select>
      <select
        aria-label="Workspace"
        value={id}
        onChange={(e) => target(e.target.value)}
      >
        <option value="">New workspace</option>
        {list.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </select>
      {!id && (
        <input
          aria-label="Workspace name"
          value={name}
          onChange={(e) => edit(e.target.value)}
        />
      )}
      <button onClick={() => connect(true)}>Save tabs</button>
      <button onClick={() => connect()}>Reconnect</button>
      <small>
        {time
          ? "Last capture · " + new Date(time).toLocaleTimeString()
          : "No capture yet"}
        <br />
        Normal HTTP(S) tabs sync locally while enabled. Private windows are
        excluded.
      </small>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Popup />);
