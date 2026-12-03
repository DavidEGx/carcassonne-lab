import { createContext, useEffect, useState } from "react";
import {
  greyWashWallBackground,
  restoreBoardBackground,
  retinaWoodBackground,
} from "../boardBackgrounds";
import { isMobileViewport } from "../responsive";

const DEFAULT_MEEPLE_STYLE = "classic-stocky-outlined";
type ArtFilter = "none" | "unsaturated" | "grayscale";

type SettingsType = {
  art_style: string;
  art_filter: ArtFilter;
  meeple_style: string;
  theme: string;
  background: string;
  reviewSound: boolean;
  autoFitBoard: boolean;
  autoFitMargin: number;
  scoreGraphShowBoard: boolean;
  scoreGraphShowTotal: boolean;
  scoreGraphShowDifference: boolean;
  scoreGraphShowBoardDifference: boolean;
  tileTimelineView: "closed" | "single" | "players" | "scores" | "stats";
};

type SettingsContextType = {
  settings: SettingsType;
  setSettings: React.Dispatch<React.SetStateAction<SettingsType>>;
};

export const getDefaultSettings = (): SettingsType => {
  const autoFitMargin =
    typeof window.matchMedia === "function" && isMobileViewport() ? 5 : 24;
  if (
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return {
      art_style: "abstractsonne",
      art_filter: "unsaturated",
      meeple_style: DEFAULT_MEEPLE_STYLE,
      theme: "dark",
      background: greyWashWallBackground,
      reviewSound: true,
      autoFitBoard: false,
      autoFitMargin,
      scoreGraphShowBoard: true,
      scoreGraphShowTotal: false,
      scoreGraphShowDifference: false,
      scoreGraphShowBoardDifference: false,
      tileTimelineView: "closed",
    };
  }

  return {
    art_style: "abstractsonne",
    art_filter: "none",
    meeple_style: DEFAULT_MEEPLE_STYLE,
    theme: "light",
    background: retinaWoodBackground,
    reviewSound: true,
    autoFitBoard: false,
    autoFitMargin,
    scoreGraphShowBoard: true,
    scoreGraphShowTotal: false,
    scoreGraphShowDifference: false,
    scoreGraphShowBoardDifference: false,
    tileTimelineView: "closed",
  };
};

export const getSettings = (): SettingsType => {
  const settingsStr = localStorage.getItem("settings") ?? "";
  const defaultSettings = getDefaultSettings();

  if (settingsStr) {
    const savedSettings = JSON.parse(settingsStr);
    let previousArtFilter: ArtFilter = savedSettings.art_style
      ? "none"
      : defaultSettings.art_filter;
    if (savedSettings.art_style === "abstractsonneunsaturated") {
      savedSettings.art_style = "abstractsonne";
      previousArtFilter = "unsaturated";
    } else if (savedSettings.art_style === "abstractsonnegrey") {
      savedSettings.art_style = "abstractsonne";
      previousArtFilter = "grayscale";
    } else if (savedSettings.art_style === "abstractsonneindividual") {
      savedSettings.art_style = "abstractsonne";
    } else if (
      ["alchemy-v2", "alchemy-v3", "alchemy-v4"].includes(
        savedSettings.art_style,
      )
    ) {
      savedSettings.art_style = "alchemy-v5";
    }

    if (
      savedSettings.meeple_style === "carved-wood-v2" ||
      savedSettings.meeple_style === "carved-wood-v3"
    ) {
      savedSettings.meeple_style = "carved-wood";
    } else if (savedSettings.meeple_style === "traditional-outlined") {
      savedSettings.meeple_style = "classic-outlined";
    } else if (
      savedSettings.meeple_style === "traditional" ||
      savedSettings.meeple_style === "clean"
    ) {
      savedSettings.meeple_style = "classic";
    }

    return {
      ...defaultSettings,
      ...savedSettings,
      art_filter:
        savedSettings.art_filter === "none" ||
        savedSettings.art_filter === "unsaturated" ||
        savedSettings.art_filter === "grayscale"
          ? savedSettings.art_filter
          : previousArtFilter,
      background: restoreBoardBackground(
        savedSettings.background,
        defaultSettings.background,
      ),
      autoFitMargin:
        typeof savedSettings.autoFitMargin === "number" &&
        Number.isFinite(savedSettings.autoFitMargin)
          ? Math.max(0, Math.min(256, Math.round(savedSettings.autoFitMargin)))
          : defaultSettings.autoFitMargin,
      scoreGraphShowBoard: savedSettings.scoreGraphShowBoard !== false,
      scoreGraphShowTotal:
        typeof savedSettings.scoreGraphShowTotal === "boolean"
          ? savedSettings.scoreGraphShowTotal
          : savedSettings.scoreGraphIncludeUnfinished === true,
      scoreGraphShowDifference: savedSettings.scoreGraphShowDifference === true,
      scoreGraphShowBoardDifference:
        savedSettings.scoreGraphShowBoardDifference === true,
      tileTimelineView:
        savedSettings.tileTimelineView === "single" ||
        savedSettings.tileTimelineView === "players" ||
        savedSettings.tileTimelineView === "scores" ||
        savedSettings.tileTimelineView === "stats"
          ? savedSettings.tileTimelineView
          : "closed",
    };
  }

  return defaultSettings;
};

export const SettingsContext = createContext<SettingsContextType>({
  settings: {
    art_style: "abstractsonne",
    art_filter: "unsaturated",
    meeple_style: DEFAULT_MEEPLE_STYLE,
    theme: "dark",
    background: greyWashWallBackground,
    reviewSound: true,
    autoFitBoard: false,
    autoFitMargin: 24,
    scoreGraphShowBoard: true,
    scoreGraphShowTotal: false,
    scoreGraphShowDifference: false,
    scoreGraphShowBoardDifference: false,
    tileTimelineView: "closed",
  },
  setSettings: () => {},
});

export default function SettingsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, setSettings] = useState(getSettings);
  useEffect(() => {
    localStorage.setItem("settings", JSON.stringify(settings));
  }, [settings]);

  return (
    <SettingsContext.Provider value={{ settings, setSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}
