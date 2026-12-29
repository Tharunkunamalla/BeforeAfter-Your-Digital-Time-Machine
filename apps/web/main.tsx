import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowUp,
  GitPullRequest,
  CodeXml,
  BookOpen,
  Gamepad2,
  ArrowDown,
  Sun,
  Moon,
  History,
  Command,
  LockKeyhole,
  Share2,
  Layers,
  Globe,
  Plus,
  Download,
  HardDrive,
  Check,
} from "lucide-react";
import { Desktop, modes } from "./demo";
import { decode, type Portable } from "../../packages/share";
import logo from "../../logo.svg";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import "./levels.css";
import { ScrollCards } from "./ScrollCards";
const repo =
  "https://github.com/Tharunkunamalla/ReDock";
const download =
  import.meta.env.VITE_DOWNLOAD_URL || repo + "/releases/latest/download/ReDock-setup.exe";
const features = [
  [
    History,
    "Time Machine",
    "Compare two snapshots and restore individual missing resources. Set a capture interval or take snapshots by hand.",
  ],
  [
    Command,
    "Quick switcher",
    "Press Ctrl + Alt + Space while ReDock is running. Search by workspace, folder, website or collection.",
  ],
  [
    Layers,
    "Focus mode",
    "Choose Switch to save a snapshot before minimizing unrelated windows. Restore the snapshot when you’re done.",
  ],
  [
    Globe,
    "Browser extension",
    "Connect Chrome, Edge or Brave through the local bridge. Keep eligible URLs, pinned tabs and supported groups.",
  ],
  [
    Share2,
    "Share a workspace",
    "Review public links and app suggestions before exporting a file or copying a compressed preview link.",
  ],
] as const;
const faq = [
  [
    "What can I bring back?",
    "Supported desktop apps, available Explorer folders, manually attached documents and VS Code projects. Browser tabs need the optional extension. Layouts are best effort.",
  ],
  [
    "Does it save unfinished work?",
    "Save your files first. ReDock reopens resources. Unsaved edits, running commands, playback and app memory are outside its scope.",
  ],
  [
    "Where does my data live?",
    "Your Windows account protects local records with DPAPI. Sharing creates a separate readable file or link after review.",
  ],
  [
    "How do I install it?",
    "Choose Download for Windows to get the latest x64 installer directly. No GitHub account is needed. The preview is unsigned, so Windows may show an unknown publisher warning. The browser extension has a separate setup guide in the repository.",
  ],
];
function Brand() {
  return (
    <a className="brand" href="./">
      <img src={logo} alt="" />
      ReDock
    </a>
  );
}
function Windows() {
  return (
    <a className="cta" href={download}>
      <i className="windows" />
      Download for Windows
    </a>
  );
}
function Preview({ data }: { data: Portable }) {
  const [selected, pick] = useState<string[]>([]),
    [message, report] = useState("");
  function open() {
    let blocked = 0;
    for (const url of selected) {
      const w = window.open("about:blank", "_blank");
      if (!w) blocked++;
      else {
        w.opener = null;
        w.location.replace(url);
      }
    }
    report(
      blocked
        ? blocked + " blocked. Use the individual links below."
        : "Open requests sent.",
    );
  }
  return (
    <main className="shared">
      <Brand />
      <h4>SHARED WORKSPACE</h4>
      <h2>{data.name}</h2>
      <p>{data.description}</p>
      <p>
        Review each destination before opening. Shared links can lead to
        external sites.
      </p>
      {data.links.map((x, i) => (
        <div key={i}>
          <input
            aria-label={"Select " + x}
            type="checkbox"
            checked={selected.includes(x)}
            onChange={(e) =>
              pick(
                e.target.checked
                  ? [...selected, x]
                  : selected.filter((y) => y !== x),
              )
            }
          />
          <Globe />
          <a href={x} target="_blank" rel="noreferrer">
            {x}
          </a>
        </div>
      ))}
      {data.apps.length > 0 && <p>Recommended apps · {data.apps.join(", ")}</p>}
      <button className="cta" disabled={!selected.length} onClick={open}>
        Open selected
      </button>
      <p>{message}</p>
      <a
        download="Shared.baworkspace"
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(data))
        }
      >
        <Download /> Download workspace file
      </a>
      <p>Choose Import on the ReDock home screen to review this file.</p>
    </main>
  );
}
function Landing() {
  const [dark, theme] = useState(false),
    [mode, change] = useState(0),
    [index, expand] = useState(0);
  const timeline = useRef<HTMLElement>(null);
  const track = useRef<ScrollTrigger | null>(null);
  function selectLevel(i: number) {
    const trigger = track.current;
    if (trigger?.isActive) {
      window.scrollTo({top: trigger.start + (trigger.end - trigger.start) * i / 2, behavior: "instant"});
    }
    timeline.current?.style.setProperty("--progress", String(i / 2));
    change(i);
  }
  useLayoutEffect(() => {
    const section = timeline.current!;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const trigger = ScrollTrigger.create({
        trigger: section,
        start: "center center",
        end: () => "+=" + window.innerHeight * 1.65,
        pin: true,
        onUpdate({ progress }) {
          section.style.setProperty("--progress", String(progress));
          change(Math.round(progress * (modes.length - 1)));
        },
      });
      track.current = trigger;
      document.fonts.ready.then(() => { if (track.current === trigger) trigger.refresh(); });
      return () => {
        track.current = null;
        section.style.removeProperty("--progress");
      };
    });
    return () => media.revert();
  }, []);
  return (
    <div className={dark ? "site dark" : "site"}>
      <nav>
        <Brand />
        <div className="links">
          <a href="#demo">How it works</a>
          <a href="#timeline">Time Machine</a>
          <a href="#features">Features</a>
          <a href="#faq">FAQ</a>
        </div>
        <div>
          <button aria-label="Change theme" onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <a href={download} className="navcta">
            Download <ArrowDown />
          </a>
        </div>
      </nav>
      <header className="hero">
        <div className="eyebrow">
          <span /> YOUR DIGITAL TIME MACHINE
        </div>
        <h1>
          Pick up exactly
          <br />
          where you <em>left off.</em>
        </h1>
        <p>Your entire workspace, saved in a moment. Restored in a click.</p>
        <div className="buttons">
          <Windows />
          <a href="#demo">
            See how it works <ArrowUpRight />
          </a>
        </div>
      </header>
      <section className="story" id="demo">
        <div className="stage">
          <Desktop story />
          <small>
            SCROLL TO CAPTURE & RESTORE <ArrowDown />
          </small>
        </div>
      </section>
      <section ref={timeline} className="wrap split" id="timeline" data-level={mode}>
        <div>
          <h4>01 / TIME MACHINE</h4>
          <h2>
            One day.
            <br />
            Many desktops.
          </h2>
          <p>
            Move through the day and bring back the tools for the task at hand.
          </p>
          <div className="modes">
            {modes.map((x, i) => (
              <button
                aria-pressed={mode === i}
                key={x}
                onClick={() => selectLevel(i)}
              >
                {i === 0 ? <CodeXml /> : i === 1 ? <BookOpen /> : <Gamepad2 />}
                {x}
              </button>
            ))}
          </div>
        </div>
        <div className="console-preview">
          <div className="level-bar">
            <b>LEVEL 0{mode + 1} / 03</b>
            <span>{modes[mode]}</span>
            <i aria-hidden="true" />
          </div>
          <Desktop mode={mode} />
          <div className="level-path">
            <div className="rail" aria-hidden="true">
              <span className="runner">
                <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges">
                  <path d="M4 1h8v2h2v2h2v7h-3v2h2v2h-5v-3H6v3H1v-2h2v-2H0V5h2V3h2z"/>
                  <path fill="white" d="M3 5h10v5H3z"/>
                  <path fill="#19191b" d="M6 6h2v3H6zm4 0h2v3h-2z"/>
                </svg>
              </span>
            </div>
          <input
            type="range"
            aria-label="Workspace timeline"
            min={0}
            max={2}
            value={mode}
            aria-valuetext={modes[mode]}
            onChange={(e) => selectLevel(+e.target.value)}
          />
          </div>
          <div className="times">
            {["09:41", "14:15", "20:30"].map((t, i) => (
              <button key={t} aria-pressed={mode === i} onClick={() => selectLevel(i)}>
                {t}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap" id="features">
        <h4>02 / FEATURES</h4>
        <h2>Keep your place.</h2>
        <div className="bento">
          <article>
            <div className="vault">
              <HardDrive />
              <LockKeyhole />
            </div>
            <h3>Local by default.</h3>
            <p>
              Your Windows account protects your library. No sign-in required
              for capture or restore.
            </p>
          </article>
          {features.map(([Icon, title, body], i) => (
            <button
              key={title}
              aria-expanded={index === i}
              onClick={() => expand(i === index ? -1 : i)}
            >
              <Icon />
              <h3>{title}</h3>
              {i === index ? <p>{body}</p> : <Plus />}
            </button>
          ))}
        </div>
      </section>
      <section className="wrap purpose" id="purpose">
        <div>
          <h4>03 / Why ReDock</h4>
          <h2>Make room for<br />what’s next.</h2>
          <p>When class starts in five minutes, tracking down every project tab later is the last thing you want to think about. We built ReDock so you can switch tasks without rebuilding your desktop each time.</p>
        </div>
        <ol>
          <li><History /><div><b>Save the project</b><p>Capture your open apps and folders, attach files, and include browser tabs with the extension.</p></div></li>
          <li><Layers /><div><b>Switch to class</b><p>Open your study workspace. Switch mode saves a snapshot first and minimizes unrelated windows.</p></div></li>
          <li><Command /><div><b>Return after class</b><p>Use Ctrl + Alt + Space to find your project and reopen supported resources. Save unfinished edits in their apps first.</p></div></li>
        </ol>
      </section>
      <ScrollCards />
      <section className="wrap faq" id="faq">
        <h4>05 / FAQ</h4>
        <h2>Good to know.</h2>
        {faq.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <section id="download">
        <img width="76" src={logo} alt="" />
        <h2>
          Leave everything.
          <br />
          Lose nothing.
        </h2>
        <Windows />
        <small>Windows x64 · Unsigned preview · Direct download</small>
      </section>
      <footer className="wrap site-footer">
        <div className="footer-credit">
          <Brand />
          <div>Your digital time machine</div>
          <div>
            Developed by{" "}
            <a
              href="https://github.com/Tharunkunamalla"
              target="_blank"
              rel="noopener noreferrer"
            >
              Tharun Kunamalla <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <a className="contribute" href={repo + "/issues"}>
            <GitPullRequest /> Open to contributions <ArrowUpRight />
          </a>
        </div>
        <div className="footer-links">
          <h3>Product</h3>
          <a href="#demo">How it works</a>
          <a href="#timeline">Time Machine</a>
          <a href="#features">Features</a>
          <a href={download}>Download</a>
        </div>
        <div className="footer-links">
          <h3>Community</h3>
          <a href={repo}>GitHub <ArrowUpRight /></a>
          <a href={repo + "#readme"}>Documentation <ArrowUpRight /></a>
          <a href={repo + "/issues/new"}>Report an issue <ArrowUpRight /></a>
          <a href="#faq">FAQ</a>
        </div>
        <div className="footer-base">
          <span>© {new Date().getFullYear()} ReDock</span>
          <a href="#">Back to top <ArrowUp /></a>
        </div>
      </footer>
    </div>
  );
}
function App() {
  if (location.hash.startsWith("#share=")) {
    try {
      return <Preview data={decode(location.hash)} />;
    } catch {
      return (
        <main className="shared">
          <Brand />
          <h2>Invalid workspace link</h2>
          <p>Ask the sender for a new file or link.</p>
        </main>
      );
    }
  }
  return <Landing />;
}
const favicon = document.createElement("link");
favicon.rel = "icon";
favicon.href = logo;
document.head.append(favicon);
createRoot(document.getElementById("root")!).render(<App />);
