import { useEffect } from "react";
import { version } from "../../../package.json";
import "./AboutPanel.css";
import useMoveShortcutLabels from "../../hooks/useMoveShortcutLabels";

const features = [
  "Build positions on an open board, place and rotate tiles, add meeples, and follow scoring.",
  "Review complete games move by move with tile counts, placement hints, and timeline controls.",
  "Search the game archive and browse tournament replays.",
  "Use the same workspace on large screens, tablets, and mobile devices.",
  "Install it as a PWA; the lab and cached games work offline after the first successful load.",
  "Choose tile and meeple styles, backgrounds, light or dark themes, and review aids.",
];

const shortcuts = (previous: string | null, next: string) => [
  { keys: ["Home"], label: "First move" },
  { keys: ["←", "→"], label: "Previous or next action" },
  {
    keys: [
      previous ? `Page Up / ${previous}` : "Page Up / Z / Y / W",
      `Page Down / ${next}`,
    ],
    label: "Previous or next full move",
  },
  { keys: ["Alt + wheel"], label: "Previous or next full move over the board" },
  {
    keys: ["Backspace"],
    label: "Toggle original analysis and last viewed variation",
  },
  {
    keys: ["Esc"],
    label:
      "Cancel tile placement, close a panel/tool, or hide the tiles/graph timeline",
  },
  { keys: ["End"], label: "Last move" },
  { keys: ["J"], label: "Jump to a move" },
  { keys: ["Space"], label: "Rotate the selected tile" },
  { keys: ["Enter"], label: "Confirm the current step" },
];

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} rel="noreferrer" target="_blank">
      {children}
      <span className="material-symbols-outlined" aria-hidden="true">
        open_in_new
      </span>
    </a>
  );
}

function AboutPanel({ onClose }: { onClose: () => void }) {
  const { previous, next } = useMoveShortcutLabels();
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <section
      data-game-escape-blocked
      aria-labelledby="about-title"
      className="catalog-view about-view"
    >
      <div className="catalog-header">
        <div>
          <span className="catalog-eyebrow">Project information</span>
          <h1 id="about-title">
            About Carcassonne Lab
            <small className="about-version">v{version}</small>
          </h1>
        </div>
      </div>

      <div className="catalog-panel about-content">
        <section className="about-intro" aria-labelledby="about-description">
          <img src="/icons/icon-192.png" alt="" />
          <div>
            <h2 id="about-description">Description</h2>
            <p>
              A browser-based board lab for exploring Carcassonne positions,
              replaying complete matches, and studying tile and meeple decisions
              at your own pace.
            </p>
          </div>
        </section>

        <section
          className="about-section about-features"
          aria-labelledby="about-features"
        >
          <h2 id="about-features">Features</h2>
          <ul>
            {features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </section>

        <section
          className="about-section about-shortcuts"
          aria-labelledby="about-shortcuts"
        >
          <h2 id="about-shortcuts">Shortcuts</h2>
          {!previous && (
            <p>
              You can also step through full moves with the two leftmost letter
              keys on the bottom row.
            </p>
          )}
          <div className="about-shortcut-list">
            {shortcuts(previous, next).map((shortcut) => (
              <div className="about-shortcut" key={shortcut.label}>
                <span className="about-shortcut-keys">
                  {shortcut.keys.map((key) => (
                    <kbd key={key}>{key}</kbd>
                  ))}
                </span>
                <span>{shortcut.label}</span>
              </div>
            ))}
          </div>
          <p className="about-section-note">
            On the board, left-click or tap to select and place. Right-click
            confirms a tile or advances the current step.
          </p>
        </section>

        <section
          className="about-section about-credits"
          aria-labelledby="about-credits"
        >
          <h2 id="about-credits">Credits &amp; licenses</h2>
          <div className="about-credit-list">
            <article>
              <h3>Game design</h3>
              <p>Carcassonne was designed by Klaus-Jürgen Wrede.</p>
            </article>

            <article>
              <h3>AI Assistant</h3>
              <p>
                Thanks to Satou (satou-aaaaa) for publishing the models and
                browser integration through Carcassonne Research. The assistant
                uses kuboyoo’s Sharakussonne and Sharakussonne Lite models and
                ccarcassonne engine (GPLv3), with Microsoft’s ONNX Runtime Web
                (MIT).
              </p>
              <div className="about-credit-meta">
                <ExternalLink href="https://github.com/satou-aaaaa/carcassonne-research">
                  Carcassonne Research
                </ExternalLink>
                <ExternalLink href="https://github.com/kuboyoo/ccarcassonne">
                  ccarcassonne
                </ExternalLink>
                <ExternalLink href="https://github.com/microsoft/onnxruntime">
                  ONNX Runtime Web
                </ExternalLink>
                <ExternalLink href="/ai/SOURCES.txt">
                  AI sources and notices
                </ExternalLink>
                <ExternalLink href="/ai/a71d2ab-ort1.31.1/GPL-3.0.txt">
                  GPLv3
                </ExternalLink>
                <ExternalLink href="/ai/a71d2ab-ort1.31.1/ORT-LICENSE.txt">
                  MIT license
                </ExternalLink>
              </div>
            </article>

            <article>
              <h3>Abstractssonne</h3>
              <p>
                Tile design by Melvin Quaresma and Héctor Madrona, with
                refinements by Iwan Bel. Lab also offers muted and grayscale
                variants.
              </p>
              <div className="about-credit-meta">
                <ExternalLink href="https://ludopedia.com.br/topico/79438/carcassonne-uma-versao-minimalista-abstrata">
                  Abstractssonne project
                </ExternalLink>
              </div>
            </article>

            <article>
              <h3>Board backgrounds</h3>
              <p>Textures by the Subtle Patterns community.</p>
              <div className="about-credit-meta">
                <ExternalLink href="https://www.toptal.com/designers/subtlepatterns/">
                  Subtle Patterns
                </ExternalLink>
                <ExternalLink href="/licenses/THIRD_PARTY_NOTICES.txt">
                  Artwork credits
                </ExternalLink>
              </div>
            </article>

            <article>
              <h3>Typography and interface icons</h3>
              <p>
                DM Sans by Colophon Foundry, Manrope by Mikhail Sharanda, and
                Material Symbols by Google.
              </p>
              <div className="about-credit-meta">
                <span>
                  DM Sans and Manrope: SIL OFL 1.1 · Material Symbols: Apache
                  2.0
                </span>
                <ExternalLink href="/licenses/THIRD_PARTY_NOTICES.txt">
                  License notices
                </ExternalLink>
              </div>
            </article>
          </div>
        </section>

        <footer className="about-footer">
          <span>
            An independent fan project. Not affiliated with or endorsed by Hans
            im Glück, its publishers, or Board Game Arena.
          </span>
          <a href="/about/">About Carcassonne Lab</a>
        </footer>
      </div>
    </section>
  );
}

export default AboutPanel;
