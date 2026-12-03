import { useContext } from "react";
import { boardBackgrounds } from "../../boardBackgrounds";
import {
  formatMeepleStyle,
  getMeepleStyleSelection,
  meepleStyleClassName,
  meepleStyleFamilies,
  type MeepleStyleSelection,
} from "../../meepleStyle";
import { STARTING_TILE_ID } from "../../model/constants";
import { SettingsContext } from "../../state/SettingsContext";
import AutoFitIcon from "../AutoFitIcon";

type ArtStyleFamily = {
  style: string;
  label: string;
  abstractStyle?: string;
};

const illustratedStyleGroups = [
  [
    {
      style: "alchemy-v5",
      abstractStyle: "alchemy",
      label: "Alchemy",
    },
    {
      style: "layered-papercut-v3",
      abstractStyle: "layered-papercut",
      label: "Layered Papercut",
    },
    {
      style: "steampunk-v3",
      abstractStyle: "steampunk",
      label: "Steampunk",
    },
    {
      style: "christmas",
      abstractStyle: "abstract-christmas",
      label: "Christmas",
    },
  ],
  [
    {
      style: "delft-blue-v3",
      abstractStyle: "delft-blue",
      label: "Delft Blue",
    },
    {
      style: "illuminated-manuscript-v3",
      abstractStyle: "illuminated-manuscript",
      label: "Illuminated Manuscript",
    },
    {
      style: "stained-glass-v3",
      abstractStyle: "stained-glass",
      label: "Stained Glass",
    },
    {
      style: "alpine-woodcut-v3",
      abstractStyle: "alpine-woodcut",
      label: "Alpine Woodcut",
    },
  ],
];

const pairedArtStyles = illustratedStyleGroups.flat();

const artStyleRows: ArtStyleFamily[][] = [
  ...illustratedStyleGroups,
  [
    { style: "c1", label: "C1" },
    { style: "c2", label: "C2" },
    { style: "abstractsonne", label: "Abstractssonne" },
  ],
];

const artFilters = [
  { filter: "unsaturated", label: "Unsaturated" },
  { filter: "grayscale", label: "Grayscale" },
] as const;

const artOptionSample = `tile tile${STARTING_TILE_ID} abstractsonne art-option-sample`;

function SettingsPanel() {
  const { settings, setSettings } = useContext(SettingsContext);
  const isDark = settings.theme === "dark";
  const meepleSelection = getMeepleStyleSelection(settings.meeple_style);
  const pairedArtStyle = pairedArtStyles.find(
    ({ style, abstractStyle }) =>
      settings.art_style === style || settings.art_style === abstractStyle,
  );
  const abstractMode = pairedArtStyle?.abstractStyle === settings.art_style;
  const isAbstractsonne = settings.art_style === "abstractsonne";

  const setArtStyle = (artStyle: string) =>
    setSettings((current) => ({ ...current, art_style: artStyle }));

  const updateMeepleStyle = (change: Partial<MeepleStyleSelection>) =>
    setSettings((current) => ({
      ...current,
      meeple_style: formatMeepleStyle({
        ...getMeepleStyleSelection(current.meeple_style),
        ...change,
      }),
    }));

  const setBg = (background: string) => {
    setSettings((prevState) => ({
      ...prevState,
      background: background,
    }));
  };
  const toggleReviewSound = () => {
    setSettings((current) => ({
      ...current,
      reviewSound: !current.reviewSound,
    }));
  };
  const toggleTheme = () => {
    setSettings((current) => ({
      ...current,
      theme: current.theme === "dark" ? "light" : "dark",
    }));
  };

  const renderArtStyle = ({ style, label, abstractStyle }: ArtStyleFamily) => {
    const preview = abstractMode && abstractStyle ? abstractStyle : style;
    const selected = settings.art_style === preview;

    return (
      <button
        key={style}
        type="button"
        className={`tiles art-style-preview selectable ${selected ? "selected" : ""}`}
        title={label}
        aria-label={label}
        aria-pressed={selected}
        onClick={() => setArtStyle(preview)}
      >
        <span
          aria-hidden="true"
          className={`tile art-style-preview-tile tile${STARTING_TILE_ID} ${preview}`}
        />
      </button>
    );
  };

  return (
    <div className="settings">
      <header className="panel-heading">
        <span>Personalize</span>
        <h1>Settings</h1>
      </header>

      <h2>Art Style</h2>
      {artStyleRows.map((styles) => (
        <div className="art-style-row" key={styles[0].style}>
          {styles.map(renderArtStyle)}
        </div>
      ))}

      <div
        className="style-picker-options art-style-options"
        role="group"
        aria-label="Art style options"
      >
        <button
          type="button"
          role="switch"
          aria-checked={abstractMode || isAbstractsonne}
          disabled={!pairedArtStyle}
          onClick={() => {
            if (pairedArtStyle) {
              setArtStyle(
                abstractMode
                  ? pairedArtStyle.style
                  : pairedArtStyle.abstractStyle,
              );
            }
          }}
        >
          <span className={artOptionSample} aria-hidden="true" />
          Abstract
        </button>
        {artFilters.map(({ filter, label }) => {
          const selected = settings.art_filter === filter;
          return (
            <button
              key={filter}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                setSettings((current) => ({
                  ...current,
                  art_filter: current.art_filter === filter ? "none" : filter,
                }))
              }
            >
              <span
                className={artOptionSample}
                data-sample-filter={filter}
                aria-hidden="true"
              />
              {label}
            </button>
          );
        })}
      </div>

      <h2>Meeple Style</h2>
      <div className="meeple-style-families" role="group" aria-label="Meeple families">
        {meepleStyleFamilies.map((family) => (
          <button
            key={family.style}
            type="button"
            className={`meeple-style-select ${meepleStyleClassName(formatMeepleStyle({ ...meepleSelection, family }))}`}
            aria-pressed={meepleSelection.family === family}
            onClick={() => updateMeepleStyle({ family })}
          >
            <span className="meeple-style-preview" aria-hidden="true">
              <span className="meeple-preview red" />
              <span className="meeple-preview red farmer" />
            </span>
            {family.label}
          </button>
        ))}
      </div>
      <div className="style-picker-options" role="group" aria-label="Meeple options">
        <button
          type="button"
          role="switch"
          aria-checked={meepleSelection.xl}
          onClick={() => updateMeepleStyle({ xl: !meepleSelection.xl })}
        >
          <span className="meeple-option-xl">XL</span>
        </button>
        <button
          type="button"
          aria-pressed={meepleSelection.finish === "outlined"}
          onClick={() =>
            updateMeepleStyle({
              finish: meepleSelection.finish === "outlined" ? undefined : "outlined",
            })
          }
        >
          <span className="meeple-option-outline">Outline</span>
        </button>
        <button
          type="button"
          aria-pressed={meepleSelection.finish === "contrast"}
          onClick={() =>
            updateMeepleStyle({
              finish: meepleSelection.finish === "contrast" ? undefined : "contrast",
            })
          }
        >
          <span className="meeple-option-contrast">Contrast</span>
        </button>
      </div>

      <h2>Background</h2>
      <div
        className={`theme background-dark selectable ${settings.background ? "" : "selected"}`}
        title="No Background"
        onClick={() => setBg("")}
      ></div>
      {boardBackgrounds.map((background) => (
        <img
          key={background.name}
          className={`theme selectable ${settings.background === background.src ? "selected" : ""}`}
          title={background.name}
          loading="lazy"
          decoding="async"
          src={background.src}
          onClick={() => setBg(background.src)}
        ></img>
      ))}

      <h2>Board</h2>
      <button
        aria-checked={settings.autoFitBoard}
        className="settings-toggle"
        onClick={() =>
          setSettings((current) => ({
            ...current,
            autoFitBoard: !current.autoFitBoard,
          }))
        }
        role="switch"
        type="button"
      >
        <span className="quick-setting-label">
          <AutoFitIcon />
          Auto-fit board
        </span>
        <span className="switch-track" aria-hidden="true">
          <span />
        </span>
      </button>
      <div className="auto-fit-margin-setting">
        <div className="auto-fit-margin-label">
          <label htmlFor="auto-fit-margin">Auto-fit margin</label>
          <output htmlFor="auto-fit-margin">{settings.autoFitMargin} px</output>
        </div>
        <input
          id="auto-fit-margin"
          type="range"
          min="0"
          max="256"
          step="1"
          value={settings.autoFitMargin}
          title="Space between the board and screen edges or controls."
          aria-valuetext={`${settings.autoFitMargin} pixels`}
          onChange={(event) => {
            const margin = Number(event.currentTarget.value);
            setSettings((current) => ({ ...current, autoFitMargin: margin }));
          }}
        />
        <div className="auto-fit-margin-scale" aria-hidden="true">
          <span>Small</span>
          <span>Large</span>
        </div>
      </div>

      <h2>Sound</h2>
      <button
        aria-checked={settings.reviewSound}
        className="settings-toggle"
        onClick={(event) => {
          toggleReviewSound();
          if (event.detail > 0) event.currentTarget.blur();
        }}
        role="switch"
        type="button"
      >
        <span className="quick-setting-label">
          <span className="material-symbols-outlined">
            {settings.reviewSound ? "volume_up" : "volume_off"}
          </span>
          Move sounds
        </span>
        <span className="switch-track" aria-hidden="true">
          <span></span>
        </span>
      </button>

      <h2>Theme</h2>
      <button
        aria-checked={isDark}
        className="settings-toggle"
        onClick={(event) => {
          toggleTheme();
          if (event.detail > 0) event.currentTarget.blur();
        }}
        role="switch"
        type="button"
      >
        <span className="quick-setting-label">
          <span className="material-symbols-outlined">
            {isDark ? "dark_mode" : "light_mode"}
          </span>
          Dark mode
        </span>
        <span className="switch-track" aria-hidden="true">
          <span></span>
        </span>
      </button>
    </div>
  );
}

export default SettingsPanel;
