import { IconChoice } from "./IconChoice";
import { useState, type CSSProperties } from "react";
import {
  Play,
  Star,
  Ellipsis,
  Folder,
  File,
  Terminal,
  Globe,
  AppWindow,
  ArrowUp,
  Pin,
  Code2,
} from "lucide-react";
import {
  compare,
  create,
  templates,
  type Space,
  type Resource,
} from "../../packages/model";
import { use, set, save, update } from "./store";
export function SymbolIcon({ item }: { item: Resource }) {
  const icon = use((s) => s.icons[item.path]);
  if (icon)
    return (
      <img
        alt={item.name}
        width={20}
        height={20}
        src={"data:image/png;base64," + icon}
      />
    );
  const Icon =
    (
      {
        Tab: Globe,
        Folder,
        Document: File,
        Terminal,
        Project: Code2,
      } as Record<string, typeof Globe>
    )[item.kind] || AppWindow;
  return <Icon aria-label={item.name} />;
}
export function Preview({ items }: { items: Resource[] }) {
  const positioned = items.filter((x) => x.layout);
  return (
    <div className="preview">
      {(positioned.length ? positioned : items)
        .slice(0, 9)
        .reverse()
        .map((x, i) => {
          const l = x.layout;
          return (
            <span
              key={i}
              title={x.name}
              style={{
                left:
                  Math.max(0, Math.min(0.88, l?.x ?? 0.12 + i * 0.06)) * 100 +
                  "%",
                top:
                  Math.max(0, Math.min(0.82, l?.y ?? 0.12 + i * 0.05)) * 100 +
                  "%",
                width: (l?.w ?? 0.51) * 100 + "%",
                height: (l?.h ?? 0.62) * 100 + "%",
              }}
            >
              <SymbolIcon item={x} />
            </span>
          );
        })}
      {!items.length && <AppWindow />}
    </div>
  );
}
export function Card({ s }: { s: Space }) {
  const rows = use((x) => x.items),
    [menu, toggle] = useState(false);
  const patch = (x: Partial<Space>) => update({ ...s, ...x });
  const duplicate = () =>
    set({
      draft: {
        ...s,
        id: crypto.randomUUID(),
        name: s.name + " copy",
        snapshot: false,
        auto: false,
        focus: false,
        restored: undefined,
      },
    });
  return (
    <article className="card" style={{ "--tint": s.color } as CSSProperties}>
      <button
        className="picture"
        aria-label={"Review " + s.name}
        onClick={() => set({ plan: s })}
      >
        <Preview items={s.items} />
      </button>
      <div className="info">
        <header>
          <h3>
            {s.icon} {s.name}
          </h3>
          <button
            title={s.snapshot ? "Pin" : "Favorite"}
            aria-pressed={!!s.favorite}
            onClick={() => patch({ favorite: !s.favorite })}
          >
            {s.snapshot ? <Pin /> : <Star />}
          </button>
          <button aria-label="More actions" onClick={() => toggle(!menu)}>
            <Ellipsis />
          </button>
        </header>
        {menu && (
          <div
            className="menu"
            onMouseLeave={() => toggle(false)}
            onClick={() => toggle(false)}
          >
            {s.trash ? (
              <>
                <button onClick={() => patch({ trash: false })}>Recover</button>
                <button
                  onClick={() =>
                    confirm("Delete permanently?") &&
                    save({ items: rows.filter((x) => x.id !== s.id) })
                  }
                >
                  Delete forever
                </button>
              </>
            ) : (
              <>
                {!s.snapshot && (
                  <button onClick={() => set({ draft: s })}>Edit</button>
                )}
                <button onClick={duplicate}>
                  {s.snapshot ? "Convert to workspace" : "Duplicate"}
                </button>
                <button onClick={() => set({ share: s })}>Share</button>
                {!s.snapshot && (
                  <button onClick={() => patch({ archive: !s.archive })}>
                    {s.archive ? "Unarchive" : "Archive"}
                  </button>
                )}
                <button onClick={() => patch({ trash: true })}>
                  Move to trash
                </button>
              </>
            )}
          </div>
        )}
        <small>
          {s.items.length} resources · {s.restored ? "Last opened " : ""}
          {new Date(s.restored || s.time).toLocaleString()}
        </small>
        <footer>
          <div className="row">
            {s.items.slice(0, 4).map((x, i) => (
              <SymbolIcon key={i} item={x} />
            ))}
          </div>
          {s.trash ? (
            <button onClick={() => patch({ trash: false })}>Recover</button>
          ) : (
            <button disabled={!s.items.length} onClick={() => set({ plan: s })}>
              <Play />
              Restore
            </button>
          )}
        </footer>
      </div>
    </article>
  );
}
export function Timeline() {
  const list = use((s) => s.items)
    .filter((x) => !x.trash && x.snapshot)
    .sort((a, b) => b.time - a.time);
  const [selectedId, selectId] = useState(""),
    [other, select] = useState("");
  if (!list.length) return <p>Take a quick snapshot to start your timeline.</p>;
  const i = Math.max(
      0,
      list.findIndex((x) => x.id === selectedId),
    ),
    s = list[i],
    before = list.find((x) => x.id === other) || list[i + 1];
  return (
    <section className="timeline">
      <header>
        <h2>{new Date(s.time).toLocaleString()}</h2>
        <small>
          {i + 1} of {list.length}
        </small>
      </header>
      <div className="scrubber">
        <button
          aria-label="Newer snapshot"
          disabled={!i}
          onClick={() => selectId(list[i - 1].id)}
        >
          ‹
        </button>
        <div className="ticks">
          <input
            aria-label="Scrub history"
            aria-valuetext={new Date(s.time).toLocaleString()}
            type="range"
            min={0}
            max={Math.max(1, list.length - 1)}
            disabled={list.length === 1}
            value={i}
            onChange={(e) => selectId(list[+e.target.value].id)}
          />
          <small>
            <span>Latest</span>
            <span>{s.auto ? "Automatic" : s.focus ? "Focus" : "Manual"}</span>
            <span>Oldest</span>
          </small>
        </div>
        <button
          aria-label="Older snapshot"
          disabled={i === list.length - 1}
          onClick={() => selectId(list[i + 1].id)}
        >
          ›
        </button>
      </div>
      <Card key={s.id} s={s} />
      <div className="history-tools">
        <button onClick={() => set({ draft: s })}>Edit snapshot</button>
      </div>
      <details className="snapshot-items">
        <summary>View apps & resources · {s.items.length}</summary>
        {s.items.map((x, j) => (
          <div className="row" key={j}>
            <SymbolIcon item={x} />
            <div className="grow">
              <b>{x.name}</b>
              <small>
                {x.kind} · {x.path}
              </small>
            </div>
            <button
              aria-label={"Restore " + x.name}
              onClick={() => set({ plan: create([x], x.name) })}
            >
              <Play />
            </button>
          </div>
        ))}
      </details>
      <h2>What changed?</h2>
      <select value={before?.id || ""} onChange={(e) => select(e.target.value)}>
        <option value="">Compare with…</option>
        {list.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name} · {new Date(x.time).toLocaleString()}
          </option>
        ))}
      </select>
      {before &&
        Object.entries(compare(before.items, s.items)).map(([key, items]) => (
          <section key={key}>
            <h4>
              {key} · {items.length}
            </h4>
            {items.map((x, i) => (
              <button
                key={i}
                onClick={() => set({ plan: create([x], x.name) })}
              >
                <Play />
                {x.name}
              </button>
            ))}
          </section>
        ))}
    </section>
  );
}
export function Gallery() {
  return (
    <div className="cards">
      {Object.entries(templates).map(([name, urls]) => (
        <button
          className="template"
          key={name}
          onClick={() =>
            set({
              draft: create(
                urls.map((x) => ({
                  kind: "Tab",
                  name: x,
                  path: "https://" + x + "/",
                })),
                name,
              ),
            })
          }
        >
          <Code2 />
          <b>{name}</b>
          <small>{urls.join(" · ")}</small>
        </button>
      ))}
    </div>
  );
}
export function Collections() {
  const { collections, items } = use(),
    [name, type] = useState("");
  return (
    <>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && !collections.find((c) => c.name === name)) {
            save({
              collections: [
                ...collections,
                { name, icon: "◫", color: "#ed2347" },
              ],
            });
            type("");
          }
        }}
      >
        <input
          placeholder="Collection name"
          value={name}
          onChange={(e) => type(e.target.value)}
        />
        <button>Create</button>
      </form>
      {collections.map((c, i) => {
        function patch(x: Partial<typeof c>) {
          if (x.name && collections.some((y) => y.name === x.name)) return;
          save({
            collections: collections.map((o) => (o === c ? { ...c, ...x } : o)),
            items: items.map((s) =>
              s.collection === c.name
                ? { ...s, collection: x.name || c.name }
                : s,
            ),
          });
        }
        return (
          <section key={i}>
            <header>
              <IconChoice icon={c.icon} onPick={patch} />
              <input
                aria-label="Rename"
                defaultValue={c.name}
                key={c.name}
                onBlur={(e) => {
                  if (e.target.value.trim()) patch({ name: e.target.value });
                }}
              />
              <button
                aria-label="Move up"
                disabled={!i}
                onClick={() => {
                  const a = [...collections];
                  a.splice(i, 1);
                  a.splice(i - 1, 0, c);
                  save({ collections: a });
                }}
              >
                <ArrowUp />
              </button>
            </header>
            <div className="cards">
              {items
                .filter((x) => x.collection === c.name && !x.trash)
                .map((s) => (
                  <Card key={s.id} s={s} />
                ))}
            </div>
          </section>
        );
      })}
      <p>Assign a workspace to a collection in its editor.</p>
    </>
  );
}
