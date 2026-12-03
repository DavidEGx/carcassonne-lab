import "./ReviewPanel.css";
import React, { lazy, Suspense, useContext, useEffect, useState } from "react";
import TilesPanel from "./TilesPanel";
import AboutPanel from "./AboutPanel";
import {
  loadCatalogPanelState,
  saveCatalogPanelState,
  type CatalogPanelState,
  type CatalogView,
} from "./catalogPanelState";
import SettingsPanel from "./SettingsPanel";
import { SettingsContext } from "../../state/SettingsContext";
import { isMobileMenuPanel } from "../mobilePanelGestures";
import ShareControl from "../ShareControl";
import AutoFitIcon from "../AutoFitIcon";
import LinesPanel from "./LinesPanel";

const SearchPanel = lazy(() => import("./SearchPanel"));

function AnalysisIcon() {
  return (
    <svg
      aria-hidden="true"
      className="analysis-flask-icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M9 3h6m-5 0v6.1l-5.1 8.2A2.4 2.4 0 0 0 7 21h10a2.4 2.4 0 0 0 2.1-3.7L14 9.1V3"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="M7.2 16h9.6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
      <path
        d="M7.2 17h9.6l1.1 1.8c.3.5-.1 1.2-.7 1.2H6.8c-.6 0-1-.7-.7-1.2L7.2 17Z"
        fill="currentColor"
        opacity=".2"
      />
    </svg>
  );
}

function ReviewPanel({
  activePanel,
  onRotateBoard,
  setActivePanel,
}: {
  activePanel: string;
  onRotateBoard: () => void;
  setActivePanel: React.Dispatch<React.SetStateAction<string>>;
}) {
  const [catalogState, setCatalogState] = useState<CatalogPanelState>(
    loadCatalogPanelState,
  );

  useEffect(() => {
    saveCatalogPanelState(catalogState);
  }, [catalogState]);
  const menuClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const panelName = e.currentTarget.getAttribute("data-panel") || "";
    setActivePanel((prevPanel) => (prevPanel === panelName ? "" : panelName));
    e.preventDefault();
  };
  const mobileMenuIsActive = isMobileMenuPanel(activePanel);
  const mobileMenuClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    setActivePanel(mobileMenuIsActive ? "" : "menu");
    e.preventDefault();
  };
  const sidePanelIsOpen = activePanel !== "";
  const widePanelIsOpen = [
    "lines",
    "bga",
    "search",
    "tournaments",
    "about",
  ].includes(activePanel);
  const catalogWidePanelIsOpen = [
    "lines",
    "bga",
    "search",
    "tournaments",
    "about",
  ].includes(activePanel);

  return (
    <aside
      className={`review_panel ${sidePanelIsOpen ? "is-open" : ""} ${widePanelIsOpen ? "is-wide" : ""} ${catalogWidePanelIsOpen ? "is-catalog-wide" : ""}`}
    >
      <nav className="menu" aria-label="Workspace tools">
        <button
          aria-label="Review tiles"
          className={activePanel === "tiles" ? "active" : ""}
          onClick={menuClick}
          data-panel="tiles"
          title="Review tiles"
          type="button"
        >
          <span className="material-symbols-outlined">dataset</span>
          <small>Review</small>
        </button>
        <button
          aria-label="Game analysis"
          className={`desktop-menu-item ${activePanel === "lines" ? "active" : ""}`}
          onClick={menuClick}
          data-panel="lines"
          title="Game analysis"
          type="button"
        >
          <AnalysisIcon />
          <small>Analysis</small>
        </button>
        <button
          aria-label="Search games"
          className={`desktop-menu-item ${activePanel === "search" ? "active" : ""}`}
          onClick={menuClick}
          data-panel="search"
          title="Search games"
          type="button"
        >
          <span className="material-symbols-outlined">search</span>
          <small>Search</small>
        </button>
        <button
          aria-label="Browse tournaments"
          className={`desktop-menu-item ${activePanel === "tournaments" ? "active" : ""}`}
          onClick={menuClick}
          data-panel="tournaments"
          title="Browse tournaments"
          type="button"
        >
          <span className="material-symbols-outlined">trophy</span>
          <small>Events</small>
        </button>
        <button
          aria-label="Review a Board Game Arena game"
          className={`desktop-menu-item ${activePanel === "bga" ? "active" : ""}`}
          onClick={menuClick}
          data-panel="bga"
          title="Review a BGA game"
          type="button"
        >
          <span aria-hidden="true" className="material-symbols-outlined">
            open_in_browser
          </span>
          <small>BGA</small>
        </button>
        <button
          aria-label="Open settings"
          className={`desktop-menu-item ${activePanel === "settings" ? "active" : ""}`}
          onClick={menuClick}
          data-panel="settings"
          title="Settings"
          type="button"
        >
          <span className="material-symbols-outlined">settings</span>
          <small>Settings</small>
        </button>
        <button
          aria-label="About Carcassonne Lab"
          className={`desktop-menu-item ${activePanel === "about" ? "active" : ""}`}
          onClick={menuClick}
          data-panel="about"
          title="About Carcassonne Lab"
          type="button"
        >
          <span className="material-symbols-outlined">info</span>
          <small>About</small>
        </button>
        <button
          aria-controls="review-panel-content"
          aria-expanded={mobileMenuIsActive}
          aria-label={mobileMenuIsActive ? "Close menu" : "Open menu"}
          className={`mobile-menu-trigger ${mobileMenuIsActive ? "active" : ""}`}
          onClick={mobileMenuClick}
          title={mobileMenuIsActive ? "Close menu" : "Menu"}
          type="button"
        >
          <span className="material-symbols-outlined">menu</span>
          <small>Menu</small>
        </button>
      </nav>
      <div className="content" id="review-panel-content" aria-live="polite">
        <Panel
          activePanel={activePanel}
          catalogState={catalogState}
          onRotateBoard={onRotateBoard}
          setCatalogState={setCatalogState}
          setActivePanel={setActivePanel}
        ></Panel>
      </div>
    </aside>
  );
}

function Panel({
  activePanel,
  catalogState,
  onRotateBoard,
  setCatalogState,
  setActivePanel,
}: {
  activePanel: string;
  catalogState: CatalogPanelState;
  onRotateBoard: () => void;
  setCatalogState: React.Dispatch<React.SetStateAction<CatalogPanelState>>;
  setActivePanel: React.Dispatch<React.SetStateAction<string>>;
}): React.ReactNode {
  if (activePanel === "tiles") {
    return <TilesPanel></TilesPanel>;
  }

  if (activePanel === "settings") {
    return <SettingsPanel></SettingsPanel>;
  }

  if (activePanel === "lines") {
    return <LinesPanel />;
  }

  if (activePanel === "menu") {
    return (
      <MobileMenu
        onRotateBoard={onRotateBoard}
        setActivePanel={setActivePanel}
      />
    );
  }

  if (
    activePanel === "search" ||
    activePanel === "tournaments" ||
    activePanel === "bga"
  ) {
    return (
      <LazyCatalogPanel
        catalogState={catalogState}
        onClose={() => setActivePanel("")}
        setCatalogState={setCatalogState}
        view={activePanel}
      />
    );
  }

  if (activePanel === "about") {
    return <AboutPanel onClose={() => setActivePanel("")} />;
  }
}

function LazyCatalogPanel({
  catalogState,
  onClose,
  setCatalogState,
  view,
}: {
  catalogState: CatalogPanelState;
  onClose: () => void;
  setCatalogState: React.Dispatch<React.SetStateAction<CatalogPanelState>>;
  view: CatalogView;
}) {
  return (
    <Suspense fallback={<CatalogPanelLoading />}>
      <SearchPanel
        catalogState={catalogState}
        onClose={onClose}
        setCatalogState={setCatalogState}
        view={view}
      />
    </Suspense>
  );
}

function CatalogPanelLoading() {
  return (
    <div className="catalog-panel-loading" role="status">
      <span className="catalog-panel-spinner" aria-hidden="true" />
      Loading catalog…
    </div>
  );
}

function MobileMenu({
  onRotateBoard,
  setActivePanel,
}: {
  onRotateBoard: () => void;
  setActivePanel: React.Dispatch<React.SetStateAction<string>>;
}) {
  const { settings, setSettings } = useContext(SettingsContext);
  const isDark = settings.theme === "dark";
  const toggleTheme = () => {
    setSettings((current) => ({
      ...current,
      theme: current.theme === "dark" ? "light" : "dark",
    }));
  };
  const toggleReviewSound = () => {
    setSettings((current) => ({
      ...current,
      reviewSound: !current.reviewSound,
    }));
  };

  const menuItems = [
    { panel: "lines", icon: "analysis", label: "Analysis" },
    { panel: "search", icon: "search", label: "Search" },
    { panel: "tournaments", icon: "trophy", label: "Events" },
    { panel: "bga", icon: "open_in_browser", label: "BGA" },
    { panel: "settings", icon: "settings", label: "Settings" },
    { panel: "about", icon: "info", label: "About" },
  ];

  return (
    <div className="mobile-app-menu">
      <a
        className="mobile-app-menu-brand"
        href="/"
        aria-label="Carcassonne Lab home"
      >
        <img src="/icons/icon-192.png" alt="" />
        <div>
          <strong>Carcassonne</strong>
          <span>Lab</span>
        </div>
      </a>
      <ShareControl mobile />
      <button
        aria-label="Rotate board 90 degrees clockwise"
        className="mobile-quick-setting"
        onClick={onRotateBoard}
        type="button"
      >
        <span className="quick-setting-label">
          <span aria-hidden="true" className="board-rotate-icon">
            ↻
          </span>
          Rotate board
        </span>
        <span aria-hidden="true" className="mobile-quick-setting-value">
          90°
        </span>
      </button>
      <button
        aria-checked={settings.autoFitBoard}
        className="mobile-quick-setting"
        onClick={(event) => {
          setSettings((current) => ({
            ...current,
            autoFitBoard: !current.autoFitBoard,
          }));
          if (event.detail > 0) event.currentTarget.blur();
        }}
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
      <button
        aria-checked={settings.reviewSound}
        className="mobile-quick-setting"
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
          Sound
        </span>
        <span className="switch-track" aria-hidden="true">
          <span></span>
        </span>
      </button>
      <button
        aria-checked={isDark}
        className="mobile-quick-setting"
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
      <div className="mobile-app-menu-items">
        {menuItems.map((item) => (
          <button
            aria-label={item.label}
            key={item.panel}
            onClick={() => setActivePanel(item.panel)}
            type="button"
          >
            <span className="quick-setting-label">
              {item.icon === "analysis" ? (
                <AnalysisIcon />
              ) : (
                <span className="material-symbols-outlined">{item.icon}</span>
              )}
              {item.label}
            </span>
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default ReviewPanel;
