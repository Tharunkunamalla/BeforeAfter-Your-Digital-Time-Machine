import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Chrome,
  CodeXml,
  FileText,
  Folder,
  FolderOpen,
  Globe,
  Headphones,
  Minus,
  Music2,
  Play,
  Plus,
  RotateCw,
  Search,
  Square,
  Terminal,
  Wifi,
  X,
} from "lucide-react";
import logo from "../../logo.svg";
import { study, gaming } from "./workspaces";
import "./workspaces.css";
gsap.registerPlugin(ScrollTrigger);
export const modes = ["Coding", "Study", "Gaming"];
const scenes = [
  [
    "Studio / Overview",
    "index.tsx",
    "Projects",
    "npm run dev",
    "Deep focus",
    "Design brief",
  ],
  [
    "Research library",
    "notes.md",
    "Coursework",
    "python study.py",
    "Piano room",
    "Reading list",
  ],
  [
    "Match history",
    "config.json",
    "Replays",
    "game stats",
    "Warm up",
    "Team roster",
  ],
];
const coding = {
  icons: [Chrome, CodeXml, FolderOpen, Terminal, Headphones, FileText],
  apps: ["Chrome", "VS Code", "Explorer", "Terminal", "Spotify", "PDF"],
};
export function Waves() {
  return (
    <svg
      className="waves"
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="silk" x2=".6" y2="1">
          <stop stopColor="#fe5b67" />
          <stop offset=".34" stopColor="#dc002e" />
          <stop offset=".73" stopColor="#68001b" />
          <stop offset="1" stopColor="#150b13" />
        </linearGradient>
      </defs>
      <path
        fill="url(#silk)"
        d="M-20 250 C380 640 505 -220 950 60 S1040 610 1340 0 V700 H0Z"
      />
      {Array.from({ length: 88 }, (_, i) => (
        <path
          key={i}
          fill="none"
          stroke={i % 4 ? "#ff9ba8" : "#480019"}
          strokeOpacity=".28"
          strokeWidth=".8"
          d={`M-40 ${195 + i * 3} C370 ${625 + i * 4} ${490 + i * 3} ${-270 + i * 6} 950 ${60 + i * 6} S1120 ${620 - i * 3} 1300 ${i * 3}`}
        />
      ))}
    </svg>
  );
}
function Inside({ n, m }: { n: number; m: number }) {
  const texts = scenes[m];
  if (n === 0)
    return (
      <>
        <div className="address">
          <ArrowLeft />
          <ArrowRight />
          <RotateCw />
          <span>
            <Globe /> workspace.local / {modes[m].toLowerCase()}
          </span>
          <Plus />
        </div>
        <div className="paper">
          <small>01 / {modes[m].toUpperCase()}</small>
          <b>{texts[0]}</b>
          <div className="thumbs">
            <i />
            <i />
            <i />
          </div>
          <hr />
          <hr />
        </div>
      </>
    );
  if (n === 1)
    return (
      <div className="code">
        <div>
          <FileText />
          <Search />
          <CodeXml />
        </div>
        <pre>
          {[
            'import { motion } from "motion"',
            "",
            "export function Workspace() {",
            "  const state = useSession()",
            "  return (",
            "    <Desktop active={state}>",
            "      <Timeline />",
            "    </Desktop>",
            "  )",
            "}",
          ].map((l, i) => (
            <span key={i}>
              <em>{i + 1}</em>
              {l}
            </span>
          ))}
        </pre>
      </div>
    );
  if (n === 2)
    return (
      <>
        <div className="address">
          <ArrowLeft />
          <span>
            Home <ChevronRight /> {texts[n]}
          </span>
        </div>
        <div className="folders">
          {["Assets", "Archive", "Notes", "Media", "Drafts", "Docs"].map(
            (x) => (
              <div key={x}>
                <Folder />
                {x}
              </div>
            ),
          )}
        </div>
      </>
    );
  if (n === 3)
    return (
      <pre className="terminal">
        ❯ {texts[n]}
        <br />
        <br />
        <em>✓</em> Ready in 184 ms
        <br />› {modes[m]} session ▋
      </pre>
    );
  if (n === 4)
    return (
      <div className="track">
        <div className="cover" />
        <div>
          <strong>{texts[n]}</strong>
          <small>On repeat</small>
        </div>
        <Play />
      </div>
    );
  return (
    <div className="paper">
      <b>{texts[n]}</b>
      <hr />
      <hr />
      <hr />
      <div className="chart">
        {[60, 35, 80, 55, 98, 67, 90].map((n, i) => (
          <i key={i} style={{ height: n + "%" }} />
        ))}
      </div>
      <hr />
    </div>
  );
}
export function Desktop({ mode = 0, story = false }: {mode?:number;story?:boolean}) {
  if (story) return <Scene story />;
  return <div className="workspace-stack">
    {modes.map((name,i)=><Scene key={name} mode={i} inactive={mode!==i}/>)}
  </div>
}
function Scene({
  mode = 0,
  story = false,
  inactive = false,
}: {
  mode?: number;
  story?: boolean;
  inactive?: boolean;
}) {
  const alternative = mode === 1 ? study : mode === 2 ? gaming : null;
  const {icons,apps}=alternative ?? coding;
  const ref = useRef<HTMLDivElement>(null),
    [top, front] = useState(-1);
  useEffect(() => {
    if (!story) return;
    const el = ref.current!,
      mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const panels = el.querySelectorAll(".panel");
      const center = (i: number, node: Element, axis: "x" | "y") => {
        const p = node as HTMLElement;
        return axis === "x"
          ? (el.offsetWidth - p.offsetWidth) / 2 - p.offsetLeft
          : (el.offsetHeight - p.offsetHeight) / 2 - p.offsetTop;
      };
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el.closest(".story"),
          start: "top top",
          end: "bottom bottom",
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      });
      tl.to(panels, {
        y: (i) => (i % 2 ? -26 : 22),
        rotation: (i) => (i % 2 ? 4 : -4),
        duration: 1,
      })
        .to(panels, {
          x: (i, t) => center(i, t, "x"),
          y: (i, t) => center(i, t, "y"),
          scale: 0.12,
          opacity: 0,
          rotation: 0,
          stagger: 0.045,
          duration: 1.4,
          ease: "power2.inOut",
        })
        .fromTo(
          el.querySelector(".saved"),
          { autoAlpha: 0, scale: 0.45 },
          { autoAlpha: 1, scale: 1, duration: 0.8 },
          "-=.42",
        )
        .to(el.closest(".story"), { "--night": 1, duration: 1.6 }, "-=.55")
        .to(el.querySelector(".saved"), {
          scale: 1.18,
          autoAlpha: 0,
          duration: 0.65,
        })
        .to(
          panels,
          {
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            opacity: 1,
            duration: 1.6,
            stagger: 0.05,
            ease: "power3.out",
          },
          "-=.35",
        );
    });
    return () => mm.revert();
  }, [story]);
  return (
    <div ref={ref} inert={inactive} className={"desktop scene" + mode}>
      {alternative ? <div className="landscape"/> : <Waves />}
      <div className="menubar">
        <img src={logo} alt="" />
        BeforeAfter <span>{modes[mode]} workspace</span>
        <Wifi /> {["9:41 AM", "2:15 PM", "8:30 PM"][mode]}
      </div>
      {icons.map((Icon, n) => (
        <div
          key={n}
          style={{ zIndex: top === n ? 12 : undefined, "--order":n } as React.CSSProperties}
          className={(alternative ? "panel alt a" : "panel p") + n}
          role="button"
          tabIndex={0}
          aria-label={"Bring " + apps[n] + " to front"}
          onClick={() => front(n)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") front(n);
          }}
        >
          <div className="bar">
            <Icon />
            {!alternative && n === 1 ? scenes[mode][1] + " — " : ""}
            {apps[n]}
            <span />
            <Minus />
            <Square />
            <X />
          </div>
          {alternative ? <div className="app-body">{alternative.contents[n]}</div> : <Inside n={n} m={mode} />}
        </div>
      ))}
      <div className="dock">
        {icons.map((Icon, n) => (
          <button key={n} aria-label={apps[n]} onClick={() => front(n)}>
            <Icon />
          </button>
        ))}
      </div>
      {story && (
        <div className="saved">
          <div>
            <img src={logo} />
            <Check />
          </div>
          <b>Workspace Saved</b>
          <span>6 windows · Stored locally</span>
        </div>
      )}
    </div>
  );
}
