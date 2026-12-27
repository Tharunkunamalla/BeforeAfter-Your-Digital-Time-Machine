import { IconChoice } from "./IconChoice";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  X,
  Plus,
  Check,
  TriangleAlert,
  Copy,
  Download,
  Play,
} from "lucide-react";
import { motion } from "motion/react";
import { create, safe, type Space, type Resource } from "../../packages/model";
import { curate, encode, parse, unpack } from "../../packages/share";
import {
  use,
  set,
  get,
  call,
  update,
  feedback,
  summary,
  restore,
  spaces,
  cancel,
  warn,
} from "./store";
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
    >
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <header>
          <h2>{title}</h2>
          {close && (
            <button aria-label="Close" onClick={close}>
              <X />
            </button>
          )}
        </header>
        {children}
        <small role="status">{use((s) => s.notice)}</small>
      </motion.div>
    </dialog>
  );
}
export async function importFile() {
  const raw = await call<string>("pick", "Import");
  if (!raw) return;
  const p = parse(raw);
  set({
    draft: {
      ...create(unpack(p), p.name),
      shared: true,
      description: p.description,
    },
  });
}
function Resources({
  items,
  selected,
  choose,
  edit,
}: {
  items: Resource[];
  selected: number[];
  choose: (x: number[]) => void;
  edit?: (i: number, x: Resource) => void;
}) {
  return (
    <>
      <header>
        <b>{selected.length} selected</b>
        <button onClick={() => choose(items.map((_, i) => i))}>All</button>
        <button onClick={() => choose([])}>None</button>
      </header>
      <div className="resources">
        {Array.from(new Set(items.map((x) => x.kind))).map((kind) => (
          <section key={kind}>
            <h4>
              {kind} · {items.filter((x) => x.kind === kind).length}
            </h4>
            {items.map(
              (x, i) =>
                x.kind === kind && (
                  <div key={i} className="row">
                    <input
                      type="checkbox"
                      aria-label={"Include " + x.name}
                      checked={selected.includes(i)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...selected, i]
                            : selected.filter((j) => j !== i),
                        )
                      }
                    />
                    <div className="grow">
                      {edit ? (
                        <input
                          value={x.name}
                          aria-label="Resource name"
                          onChange={(e) =>
                            edit(i, { ...x, name: e.target.value })
                          }
                        />
                      ) : (
                        <b>{x.name}</b>
                      )}
                      <small>
                        {x.title} {x.path}
                      </small>
                      {[
                        "App",
                        "Terminal",
                        "Unavailable",
                        "Recommendation",
                      ].includes(kind) && (
                        <small className="accent">
                          {kind === "App"
                            ? "Application only · no unsaved state"
                            : kind === "Terminal"
                              ? "Fresh shell only"
                              : kind === "Recommendation"
                                ? "Recommendation only · add a local app to launch"
                                : "Window inaccessible"}
                        </small>
                      )}
                      {edit && kind === "Terminal" && (
                        <input
                          placeholder="Optional working directory"
                          value={x.directory || ""}
                          onChange={(e) =>
                            edit(i, { ...x, directory: e.target.value })
                          }
                        />
                      )}
                    </div>
                  </div>
                ),
            )}
          </section>
        ))}
      </div>
    </>
  );
}
function Editor({ space }: { space: Space }) {
  const [s, change] = useState(space),
    [selected, choose] = useState(space.items.map((_, i) => i)),
    [kind, pick] = useState("Tab"),
    [url, type] = useState(""),
    [target, switchTo] = useState(""),
    collections = use((s) => s.collections);
  const patch = (v: Partial<Space>) => change({ ...s, ...v });
  async function add() {
    const path =
      kind === "Tab" ? safe(url)?.href : await call<string>("pick", kind);
    if (!path) {
      if (kind === "Tab") warn("Enter a valid HTTP or HTTPS URL");
      return;
    }
    patch({
      items: [
        ...s.items,
        {
          kind,
          path,
          name:
            kind === "Tab"
              ? new URL(path).hostname
              : path.split(/[\\/]/).pop() || path,
        },
      ],
    });
    choose([...selected, s.items.length]);
    type("");
  }
  async function finish() {
    const row = {
      ...s,
      items: s.items.filter((_, i) => selected.includes(i)),
      time: s.snapshot ? s.time : Date.now(),
      favorite: s.auto ? true : s.favorite,
    };
    try {
      await update(row);
    } catch (error) {
      feedback("Save failed", "Check your local storage and retry", true);
      return warn(error);
    }
    feedback(
      s.snapshot ? "Snapshot updated" : "Workspace saved",
      summary(row.items),
    );
    set({ draft: undefined });
    if (target) {
      const next = spaces().find((x) => x.id === target);
      if (next) await restore(next, next.items, "Switch");
    }
  }
  return (
    <Modal
      title={s.snapshot ? "Edit snapshot" : "Workspace details"}
      close={() => set({ draft: undefined })}
    >
      {s.auto && (
        <small>Editing pins this snapshot to keep it in your timeline.</small>
      )}
      <div className="row">
        <IconChoice icon={s.icon} onPick={patch} />
        <input
          className="grow"
          autoFocus
          placeholder="Name"
          value={s.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
        <label>
          <input
            type="checkbox"
            checked={!!s.auto || !!s.favorite}
            disabled={!!s.auto}
            onChange={(e) => patch({ favorite: e.target.checked })}
          />{" "}
          {s.snapshot ? "Pin" : "Favorite"}
        </label>
      </div>
      <input
        placeholder="Description"
        value={s.description}
        onChange={(e) => patch({ description: e.target.value })}
      />
      <div className="row">
        <input
          className="grow"
          placeholder="Tags, separated by commas"
          value={s.tags}
          onChange={(e) => patch({ tags: e.target.value })}
        />
        <select
          className="collection-choice"
          aria-label="Collection"
          value={s.collection}
          onChange={(e) => patch({ collection: e.target.value })}
        >
          <option value="">No collection</option>
          {collections.map((x) => (
            <option key={x.name}>{x.name}</option>
          ))}
        </select>
      </div>
      <div className="row">
        <select value={kind} onChange={(e) => pick(e.target.value)}>
          {["Tab", "Folder", "Document", "Project", "App"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {kind === "Tab" && (
          <input
            className="grow"
            placeholder="https://"
            value={url}
            onChange={(e) => type(e.target.value)}
          />
        )}
        <button onClick={add}>
          <Plus />
          Add {kind}
        </button>
      </div>
      <Resources
        items={s.items}
        selected={selected}
        choose={choose}
        edit={(i, x) =>
          patch({ items: s.items.map((y, j) => (j === i ? x : y)) })
        }
      />
      <footer>
        <select value={target} onChange={(e) => switchTo(e.target.value)}>
          <option value="">Stay here</option>
          {spaces()
            .filter((x) => x.id !== s.id)
            .map((x) => (
              <option key={x.id} value={x.id}>
                Switch to {x.name}
              </option>
            ))}
        </select>
        <button disabled={!s.name.trim()} className="primary" onClick={finish}>
          {target
            ? "Save and switch"
            : s.snapshot
              ? "Save snapshot"
              : "Save workspace"}
        </button>
      </footer>
    </Modal>
  );
}
function Plan({ space }: { space: Space }) {
  const [selected, choose] = useState(space.items.map((_, i) => i)),
    [mode, change] = useState(get().prefs.mode);
  return (
    <Modal
      title={"Restore " + space.name}
      close={() => set({ plan: undefined })}
    >
      <div className="row">
        {["Merge", "Switch", "Selective"].map((x) => (
          <button
            key={x}
            className={mode === x ? "active" : ""}
            onClick={() => {
              change(x);
              choose(x === "Selective" ? [] : space.items.map((_, i) => i));
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <p>
        {mode === "Switch"
          ? "Save a snapshot and minimize unrelated windows first."
          : "Existing windows stay open. Review the targets below."}
      </p>
      <Resources items={space.items} selected={selected} choose={choose} />
      <footer>
        <button
          disabled={!selected.length}
          className="primary"
          onClick={() =>
            restore(
              space,
              space.items.filter((_, i) => selected.includes(i)),
              mode,
            )
          }
        >
          <Play />
          Restore {selected.length} items
        </button>
      </footer>
    </Modal>
  );
}
function Sharing({ space }: { space: Space }) {
  const [p, edit] = useState(() => curate(space)),
    [link, out] = useState("");
  async function send(file: boolean) {
    const text = JSON.stringify(p);
    parse(text);
    if (file) {
      if (await call("export", text)) warn("Portable file saved");
    } else {
      const base = safe(get().prefs.site);
      if (!base) throw Error("Set the preview site URL in Settings");
      base.hash = encode(p);
      out(base.href);
      await navigator.clipboard.writeText(base.href);
      warn("Link copied");
    }
    await update({ ...space, shared: true });
  }
  return (
    <Modal
      title="Review before sharing"
      close={() => set({ share: undefined })}
    >
      <p>
        Queries, fragments, private titles and local paths are excluded. Check
        paths for private identifiers. Anyone with the link can read these
        items.
      </p>
      <input
        aria-label="Public name"
        value={p.name}
        onChange={(e) => edit({ ...p, name: e.target.value })}
      />
      <input
        placeholder="Public description"
        value={p.description}
        onChange={(e) => edit({ ...p, description: e.target.value })}
      />
      {(["links", "apps"] as const).map((k) => (
        <section key={k}>
          <h4>{k}</h4>
          {p[k].map((x) => (
            <div className="row" key={x}>
              <span className="grow">{x}</span>
              <button
                aria-label="Remove"
                onClick={() => edit({ ...p, [k]: p[k].filter((y) => x !== y) })}
              >
                <X />
              </button>
            </div>
          ))}
        </section>
      ))}
      <small>
        Preview host · {get().prefs.site}{" "}
        {get().prefs.site.includes("localhost") && "· local development only"}
      </small>
      {link && <input readOnly value={link} />}
      <footer>
        <button onClick={() => send(true)}>
          <Download />
          Export file
        </button>
        <button className="primary" onClick={() => send(false)}>
          <Copy />
          Copy link
        </button>
      </footer>
    </Modal>
  );
}
export function Dialogs() {
  const { draft, share, plan, results, busy } = use();
  if (draft) return <Editor space={draft} />;
  if (share) return <Sharing space={share} />;
  if (plan) return <Plan space={plan} />;
  if (results) {
    const failed = results.filter((x) => x.failed).map((x) => x.item);
    return (
      <Modal
        title={busy ? "Restoring…" : "Restore report"}
        close={busy ? undefined : () => set({ results: undefined })}
      >
        {results.map((r, i) => (
          <div key={i} className="row">
            {r.failed ? <TriangleAlert /> : <Check />}
            <div>
              {r.item.name}
              <small>{r.text}</small>
            </div>
          </div>
        ))}
        <footer>
          {busy ? (
            <button onClick={cancel}>Cancel remaining</button>
          ) : (
            <>
              {!!failed.length && (
                <button
                  onClick={() =>
                    set({ plan: create(failed, "Retry"), results: undefined })
                  }
                >
                  Review failures
                </button>
              )}
              <button onClick={() => set({ results: undefined })}>
                Finish
              </button>
            </>
          )}
        </footer>
      </Modal>
    );
  }
  return null;
}
