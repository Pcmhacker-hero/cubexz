import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Cubex — Scan & Solve Your Rubik's Cube in 3D" },
      {
        name: "description",
        content:
          "Cubex scans your Rubik's cube with your webcam, validates the colors and animates a step-by-step 3D solution.",
      },
      { property: "og:title", content: "Cubex — Scan & Solve Your Rubik's Cube in 3D" },
      {
        property: "og:description",
        content:
          "Webcam cube scanner, instant validation, Kociemba solver and an animated 3D walkthrough of every move.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap",
      },
      { rel: "stylesheet", href: "/css/styles.css" },
      { rel: "stylesheet", href: "/css/premium.css" },
    ],
  }),
  component: Index,
});

const FACES = ["F", "R", "B", "L", "U", "D"] as const;
const NET_FACES = ["U", "L", "F", "R", "B", "D"] as const;

const PALETTE: Array<{ color: string; title: string }> = [
  { color: "U", title: "White (U)" },
  { color: "R", title: "Red (R)" },
  { color: "F", title: "Green (F)" },
  { color: "D", title: "Yellow (D)" },
  { color: "L", title: "Orange (L)" },
  { color: "B", title: "Blue (B)" },
];

function Cube3DIcon() {
  return (
    <div className="cube-3d">
      <div className="cube-face cube-front" />
      <div className="cube-face cube-back" />
      <div className="cube-face cube-left" />
      <div className="cube-face cube-right" />
      <div className="cube-face cube-top" />
      <div className="cube-face cube-bottom" />
    </div>
  );
}

function FacePreview({ face }: { face: string }) {
  return (
    <div className="face-preview" data-face={face}>
      <div className="face-preview-label">{face}</div>
      <div className="face-mini-grid">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="mini-sticker" />
        ))}
      </div>
      <div className="face-preview-status" />
    </div>
  );
}

function NetFace({ face }: { face: string }) {
  return (
    <div className="net-face" data-face={face}>
      <div className="net-face-label">{face}</div>
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className="net-sticker" data-face={face} data-index={i} />
      ))}
    </div>
  );
}

function Index() {
  useEffect(() => {
    const script = document.createElement("script");
    script.type = "module";
    script.src = "/js/app.js";
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  return (
    <div id="app">
      <header id="app-header">
        <h1 id="app-title">Cubex — Rubik&apos;s Cube Solver</h1>
        <p
          style={{
            textAlign: "center",
            color: "var(--text-secondary)",
            fontSize: "0.9rem",
            marginTop: "6px",
            marginBottom: "22px",
          }}
        >
          Scan · Verify · Solve · Animate — built by Prakash Chand Meena
        </p>

        <nav id="step-indicators">
          {["Scan", "Verify", "Solve", "Play"].map((label, i) => (
            <div key={label} style={{ display: "contents" }}>
              {i > 0 && <div className="step-connector" />}
              <div className={`step${i === 0 ? " active" : ""}`} data-step={i + 1}>
                <div className="step-number">{i + 1}</div>
                <div className="step-label">{label}</div>
              </div>
            </div>
          ))}
        </nav>
      </header>

      {/* ===================== PHASE 1 — SCAN ===================== */}
      <section id="phase-scan" className="phase active">
        <div id="scan-left">
          <div id="webcam-container">
            <video id="webcam-video" autoPlay playsInline muted />
            <canvas id="scan-overlay" />
          </div>
          <div
            style={{
              marginTop: "12px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              justifyContent: "center",
            }}
          >
            <input
              type="checkbox"
              id="mirror-camera-cb"
              defaultChecked
              style={{ accentColor: "var(--accent-solid)" }}
            />
            <label
              htmlFor="mirror-camera-cb"
              style={{ color: "var(--text-secondary)", fontSize: "0.85rem", cursor: "pointer" }}
            >
              Mirror video (uncheck if left/right colors are flipped)
            </label>
          </div>

          <div id="scan-controls">
            <div id="current-face-indicator">
              <span id="face-label">Front (F)</span>
              <span id="face-color-dot" />
              <div id="scan-cube-icon">
                <Cube3DIcon />
              </div>
            </div>
            <div id="scan-instruction" className="scan-instruction">
              Show the Front (Green) face. Make sure White is pointing UP.
            </div>
            <button id="btn-capture" className="btn btn-primary">
              Capture Face
            </button>
          </div>
        </div>

        <div id="scan-right">
          <h3>Scanned Faces</h3>
          <div id="face-preview-grid">
            {FACES.map((f) => (
              <FacePreview key={f} face={f} />
            ))}
          </div>
          <button id="btn-skip-scan" className="btn btn-ghost">
            Enter Manually Instead
          </button>
          <button id="btn-goto-verify" className="btn btn-primary" disabled>
            Continue to Verify →
          </button>
        </div>
      </section>

      {/* ===================== PHASE 2 — VERIFY ===================== */}
      <section id="phase-verify" className="phase">
        <h2>Verify &amp; Correct Colors</h2>
        <p className="phase-subtitle">
          Click any sticker to repaint it. Make sure every face matches your physical cube.
        </p>

        <div id="cube-net-container">
          {NET_FACES.map((f) => (
            <NetFace key={f} face={f} />
          ))}
        </div>

        <div id="color-palette">
          {PALETTE.map((p) => (
            <div key={p.color} className="palette-color" data-color={p.color} title={p.title} />
          ))}
        </div>

        <div id="verify-actions">
          <button id="btn-back-scan" className="btn btn-ghost">
            ← Back to Scan
          </button>
          <button id="btn-clear-all" className="btn btn-ghost">
            Clear
          </button>
          <button id="btn-flip-faces" className="btn btn-ghost">
            Flip Faces
          </button>
          <button id="btn-validate" className="btn btn-secondary">
            Validate
          </button>
          <span id="validation-message" />
          <button id="btn-solve" className="btn btn-primary" disabled>
            Solve It
          </button>
        </div>
      </section>

      {/* ===================== PHASE 3 — SOLVE ===================== */}
      <section id="phase-solve" className="phase">
        <div className="solve-content">
          <div id="solve-cube-icon">
            <Cube3DIcon />
          </div>
          <div id="solve-status">Initializing solver engine...</div>
          <div id="solve-progress-container">
            <div id="solve-progress-bar" />
          </div>
          <div id="solve-result" style={{ display: "none" }} />
          <button
            id="btn-solve-back"
            className="btn btn-ghost"
            style={{ display: "none", marginTop: "24px" }}
          >
            ← Go Back &amp; Fix Colors
          </button>
        </div>
      </section>

      {/* ===================== PHASE 4 — ANIMATE ===================== */}
      <section id="phase-animate" className="phase">
        <div id="animate-layout">
          <div id="cube-3d-container" />

          <div id="solution-panel" className="glass-card">
            <h3>Solution Steps</h3>
            <div id="move-counter">Move 0 of 18</div>
            <div id="move-list" />
            <div id="move-description">Press play to begin the solution.</div>

            <div id="playback-controls">
              <button id="btn-first" className="btn btn-icon" title="First">
                ⏮
              </button>
              <button id="btn-prev" className="btn btn-icon" title="Previous">
                ◀
              </button>
              <button id="btn-play" className="btn btn-icon btn-play" title="Play">
                ▶
              </button>
              <button id="btn-next" className="btn btn-icon" title="Next">
                ▶
              </button>
              <button id="btn-last" className="btn btn-icon" title="Last">
                ⏭
              </button>
            </div>

            <div id="speed-control">
              <label htmlFor="speed-slider">Speed</label>
              <input type="range" id="speed-slider" min="0.25" max="3" step="0.25" defaultValue="1" />
              <span id="speed-label">1.0x</span>
            </div>

            <button id="btn-new-solve" className="btn btn-primary">
              Solve Another Cube
            </button>
          </div>
        </div>
      </section>

      <p id="cx-footer">CUBEX · Kociemba solver · Three.js 3D engine</p>
    </div>
  );
}
