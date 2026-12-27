import {
  BookOpen,
  NotebookPen,
  Calculator,
  Youtube,
  StickyNote,
  FileText,
  Gamepad2,
  MessagesSquare,
  Rocket,
  Headphones,
  Aperture,
  Activity,
} from "lucide-react";

export const study = {
  icons: [FileText, BookOpen, NotebookPen, Youtube, Calculator, StickyNote],
  apps: [
    "PDF Reader",
    "Wikipedia",
    "OneNote",
    "YouTube",
    "Calculator",
    "Study notes",
  ],
  contents: [
    <>
      <small>PHYSICS 101　 /　 42 OF 86</small>
      <h3>Orbital motion</h3>
      <div className="orbit">
        <i />
      </div>
      <b>Kepler’s second law</b>
      <div>Equal areas are swept out in equal times.</div>
    </>,
    <>
      <h3>Gravitation</h3>
      <hr />
      From Wikipedia, the free encyclopedia
      <br />
      <br />
      Gravity is the attraction between objects with mass. It keeps planets in
      orbit around the Sun.
    </>,
    <>
      <small>SCIENCE　 /　 WEEK 06</small>
      <h3>Lecture notes</h3>
      <div className="ruled">
        01　Newton’s law of gravity
        <br />
        02　Circular orbits
        <br />
        <b>F = G m₁m₂ / r²</b>
        <br />
        03　Escape velocity
      </div>
    </>,
    <>
      <div className="lecture">
        v² = GM / r<br />
        ▶　12:48 ━━━━━ 32:06
      </div>
      <b>Understanding orbital speed</b>
    </>,
    <>
      <div className="sum">
        9.81 × 60<h3>588.6</h3>
      </div>
      <div className="keys">
        {"789÷456×123−0.=+".split("").map((x, i) => (
          <span key={i}>{x}</span>
        ))}
      </div>
    </>,
    <>
      <b>Before Friday</b>
      <br />
      ✓　Read chapter 6<br />
      □　Solve Q. 4–8
      <br />
      □　Submit lab report
    </>,
  ],
};
export const gaming = {
  icons: [Gamepad2, MessagesSquare, Rocket, Headphones, Aperture, Activity],
  apps: [
    "Steam",
    "Discord",
    "Game launcher",
    "Spotify",
    "OBS Studio",
    "Performance",
  ],
  contents: [
    <>
      <small>STORE　　 LIBRARY　　 COMMUNITY</small>
      <div className="racer">
        <b>
          APEX
          <br />
          DRIFT
        </b>
      </div>
      <strong>▶　PLAY</strong>　 28.4 hrs played
    </>,
    <>
      <b>#　squad-chat</b>
      <hr />
      <div className="chat">
        <i /> <b>Mika</b>　20:28
        <br />
        Ready for ranked?
      </div>
      <div className="chat">
        <i /> <b>Jay</b>　20:29
        <br />
        Joining now!
      </div>
      <small>◉　Voice connected</small>
    </>,
    <>
      <small>SEASON 04　 /　 ONLINE</small>
      <h3>Neon Circuit</h3>Ranked doubles　 2 / 2<br />
      <strong>FIND MATCH</strong>
    </>,
    <div className="now">
      <i />
      <div>
        <b>Night drive</b>
        <br />
        Synthwave mix
      </div>
      Ⅱ
    </div>,
    <>
      <div className="stream">◉ REC　00:12:45</div>Game Capture　 ▰▰▰▰▱
      <br />
      Mic / Aux　　　 ▰▰▱▱▱
    </>,
    <>
      <b>144 FPS</b>　 GPU 68°C
      <div className="meters">
        {[
          40, 55, 44, 45, 72, 53, 78, 65, 75, 69, 85, 90, 78, 72, 80, 75, 95,
          83, 80, 88,
        ].map((h, i) => (
          <i key={i} style={{ height: h + "%" }} />
        ))}
      </div>
      CPU 36%　　 GPU 82%
    </>,
  ],
};
