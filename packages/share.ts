import { deflateSync, Inflate, strFromU8, strToU8 } from "fflate";
import { safe, type Space, type Resource } from "./model";
export type Portable = {
  version: 1;
  name: string;
  description: string;
  links: string[];
  apps: string[];
};
function publicLink(path: string) {
  const u = safe(path);
  if (
    !u ||
    !u.hostname.includes(".") ||
    /localhost$|\.local$|\.internal$|^\d+\.\d+\.\d+\.\d+$/i.test(u.hostname)
  )
    return null;
  u.search = "";
  u.hash = "";
  return u.href;
}
export function curate(s: Space): Portable {
  const links = s.items
    .filter((x) => x.kind === "Tab")
    .map((x) => publicLink(x.path))
    .filter((x): x is string => !!x);
  const apps = s.items
    .filter((x) => x.kind === "App" || x.kind === "Recommendation")
    .map((x) =>
      x.kind === "App"
        ? x.path
            .split(/[\\/]/)
            .pop()!
            .replace(/\.exe$/i, "")
        : x.name,
    )
    .filter((x) => /^[\w .+-]{1,60}$/.test(x));
  return {
    version: 1,
    name: "Shared workspace",
    description: "",
    links: [...new Set(links)],
    apps: [...new Set(apps)],
  };
}
export function parse(text: string): Portable {
  if (strToU8(text).length > 200000) throw Error("File exceeds 200 KB");
  const p = JSON.parse(text);
  if (
    !p ||
    Object.keys(p).sort().join() !== "apps,description,links,name,version" ||
    p.version !== 1 ||
    typeof p.name !== "string" ||
    !p.name.trim() ||
    p.name.length > 100 ||
    typeof p.description !== "string" ||
    p.description.length > 500 ||
    !Array.isArray(p.links) ||
    p.links.length > 200 ||
    p.links.some(
      (x: unknown) =>
        typeof x !== "string" || x.length > 2048 || publicLink(x) !== x,
    ) ||
    !Array.isArray(p.apps) ||
    p.apps.length > 50 ||
    p.apps.some(
      (x: unknown) => typeof x !== "string" || !/^[-\w .+]{1,60}$/.test(x),
    )
  )
    throw Error("Invalid or unsafe workspace");
  return p;
}
export function unpack(p: Portable): Resource[] {
  return [
    ...p.links.map((path) => ({
      kind: "Tab",
      path,
      name: new URL(path).hostname,
    })),
    ...p.apps.map((name) => ({ kind: "Recommendation", path: "", name })),
  ];
}
export function encode(p: Portable) {
  const text = JSON.stringify(p);
  parse(text);
  const data = deflateSync(strToU8(text));
  if (data.length > 4500) throw Error("Use file export for larger spaces");
  return "#share=" + btoa(String.fromCharCode(...data));
}
export function decode(fragment: string) {
  if (fragment.length > 6010 || !fragment.startsWith("#share="))
    throw Error("Invalid link");
  let text = "",
    length = 0;
  const stream = new Inflate((bytes) => {
    length += bytes.length;
    if (length > 200000) throw Error("Oversized workspace");
    text += strFromU8(bytes);
  });
  stream.push(
    Uint8Array.from(atob(fragment.slice(7)), (c) => c.charCodeAt(0)),
    true,
  );
  return parse(text);
}
