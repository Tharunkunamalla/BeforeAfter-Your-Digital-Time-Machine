import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./cards.css";

gsap.registerPlugin(ScrollTrigger);

const moments = [
  [
    "Before a meeting",
    "Save your coding setup, then switch to your notes and slides. Your project stays one shortcut away.",
  ],
  [
    "Between classes",
    "Keep each course in its own workspace. Open the right readings and folders when the next lecture starts.",
  ],
  [
    "After a restart",
    "Turn on sign-in restore to reopen the apps and folders from your last shutdown snapshot.",
  ],
  [
    "Back to research",
    "Connect the browser extension to bring back eligible tabs, pinned pages and groups in their original profile.",
  ],
  [
    "When plans change",
    "Find an earlier snapshot in Timeline and pick just the windows you need for the rest of the day.",
  ],
  [
    "For the next person",
    "Share a project starter kit with selected links and suggested apps. Your local file paths stay on your PC.",
  ],
];

export function ScrollCards() {
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = section.current!;
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion: no-preference) and (min-height: 550px)",
      () => {
        const cards = Array.from(root.querySelectorAll("li"));
        const draw = (progress: number) => {
          const raw = progress * (cards.length - 1);
          const stepIndex = Math.floor(raw);
          const position =
            stepIndex + gsap.utils.clamp(0, 1, (raw - stepIndex - 0.14) / 0.72);
          const step = Math.max(
            cards[0].offsetWidth * 1.08,
            root.clientWidth * 0.235,
          );
          cards.forEach((card, i) => {
            const offset = i - position;
            const distance = Math.abs(offset);
            card.style.transform = `translate(-50%,-50%) translate(${offset * step}px,${-offset * 12}svh) rotate(${-offset * 26}deg) scale(${1 - Math.min(distance, 1) * 0.32})`;
            card.style.opacity = String(
              Math.min(1, Math.max(0, 2.6 - distance)),
            );
            card.style.zIndex = String(Math.round(100 - distance * 10));
          });
        };
        draw(0);
        const tween = gsap.to(
          { position: 0 },
          {
            position: 1,
            ease: "none",
            onUpdate() {
              draw(this.progress());
            },
            scrollTrigger: {
              trigger: root,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.28,
              onRefresh: (self) => draw(self.progress),
            },
          },
        );
        document.fonts.ready.then(() => tween.scrollTrigger?.refresh());
        return () => {
          tween.kill();
          cards.forEach((card) => card.removeAttribute("style"));
        };
      },
    );
    return () => media.revert();
  }, []);
  return (
    <section id="moments" ref={section} aria-labelledby="moments-title">
      <div className="moments-stage">
        <div>
          <h4>04 / ReDock in use</h4>
          <h2 id="moments-title">
            Six ways to
            <br />
            pick up again.
          </h2>
        </div>
        <ol>
          {moments.map(([title, body], i) => (
            <li key={title}>
              <span aria-hidden="true">0{i + 1}</span>
              <h3>{title}.</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
