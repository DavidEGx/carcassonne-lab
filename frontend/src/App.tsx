import "./App.css";
import "../generated/tile-styles/c1.css";
import "../generated/tile-styles/c2.css";
import "../generated/tile-styles/abstractsonne.css";
import "../generated/tile-styles/alchemy.css";
import "../generated/tile-styles/alchemy-v5.css";
import "../generated/tile-styles/steampunk.css";
import "../generated/tile-styles/steampunk-v3.css";
import "../generated/tile-styles/illuminated-manuscript.css";
import "../generated/tile-styles/illuminated-manuscript-v3.css";
import "../generated/tile-styles/stained-glass.css";
import "../generated/tile-styles/stained-glass-v3.css";
import "../generated/tile-styles/abstract-christmas.css";
import "../generated/tile-styles/christmas.css";
import "../generated/tile-styles/delft-blue.css";
import "../generated/tile-styles/delft-blue-v3.css";
import "../generated/tile-styles/layered-papercut.css";
import "../generated/tile-styles/layered-papercut-v3.css";
import "../generated/tile-styles/alpine-woodcut.css";
import "../generated/tile-styles/alpine-woodcut-v3.css";
import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useLocation, useNavigate } from "react-router";
import ReviewPanel from "./components/review_panel/ReviewPanel";
import GamePanel from "./components/GamePanel";
import ThemeSelector from "./components/ThemeSelector";
import PlayersPanel from "./components/players_panel/PlayersPanel";
import { SettingsContext } from "./state/SettingsContext";
import { denimBackground, retinaWoodBackground } from "./boardBackgrounds";
import {
  isMobilePanelDismissible,
  mobilePanelSwipeAction,
} from "./components/mobilePanelGestures";
import { isMobileViewport, MOBILE_VIEWPORT_QUERY } from "./responsive";
import TabletInstallPrompt from "./components/TabletInstallPrompt";
import ShareControl from "./components/ShareControl";
import AutoFitIcon from "./components/AutoFitIcon";
import { useGameDocument } from "./state/GameContext";
import { useReviewWorkspace } from "./state/ReviewWorkspaceContext";
import { reviewTitle } from "./state/reviewWorkspaceModel";
import {
  getTournamentBrowseSearch,
  readRememberedTournamentBrowseLocation,
  readTournamentBrowseLocation,
  rememberTournamentBrowseLocation,
} from "./components/review_panel/tournamentBrowseUrl";

const LINKED_LOCAL_PANELS = new Set([
  "about",
  "bga",
  "lines",
  "search",
  "settings",
]);

function readLinkedLocalPanel(search: string) {
  const panel = new URLSearchParams(search).get("panel");
  return panel && LINKED_LOCAL_PANELS.has(panel) ? panel : null;
}

function AppHeader({ onRotateBoard }: { onRotateBoard: () => void }) {
  const { settings, setSettings } = useContext(SettingsContext);
  const isDark = settings.theme === "dark";
  const toggleTheme = () => {
    setSettings((current) => ({
      ...current,
      theme: current.theme === "dark" ? "light" : "dark",
      background:
        current.theme === "dark" ? retinaWoodBackground : denimBackground,
    }));
  };
  const toggleReviewSound = () => {
    setSettings((current) => ({
      ...current,
      reviewSound: !current.reviewSound,
    }));
  };

  return (
    <header className="app-header">
      <a className="app-brand" href="/" aria-label="Carcassonne Lab home">
        <img src="/icons/icon-192.png" alt="" />
        <div>
          <strong>Carcassonne</strong>
          <span>Lab</span>
        </div>
      </a>
      <PlayersPanel variant="header" />
      <div className="app-header-actions">
        <ShareControl />
        <button
          aria-label="Rotate board 90 degrees clockwise"
          className="icon-button board-rotate-control"
          onClick={onRotateBoard}
          title="Rotate board 90° clockwise"
          type="button"
        >
          <span aria-hidden="true" className="board-rotate-icon">
            ↻
          </span>
        </button>
        <button
          aria-label="Auto-fit board"
          aria-pressed={settings.autoFitBoard}
          className="icon-button auto-fit-control"
          onClick={(event) => {
            setSettings((current) => ({
              ...current,
              autoFitBoard: !current.autoFitBoard,
            }));
            if (event.detail > 0) event.currentTarget.blur();
          }}
          title={`Auto-fit board: ${settings.autoFitBoard ? "on" : "off"}. Keep all tiles and placeholders visible.`}
          type="button"
        >
          <AutoFitIcon />
        </button>
        <button
          aria-label={`${settings.reviewSound ? "Disable" : "Enable"} move sounds`}
          aria-pressed={settings.reviewSound}
          className="icon-button sound-toggle"
          onClick={(event) => {
            toggleReviewSound();
            if (event.detail > 0) event.currentTarget.blur();
          }}
          title={`${settings.reviewSound ? "Disable" : "Enable"} move sounds`}
          type="button"
        >
          <span className="material-symbols-outlined">
            {settings.reviewSound ? "volume_up" : "volume_off"}
          </span>
        </button>
        <button
          aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
          className="icon-button theme-toggle"
          onClick={(event) => {
            toggleTheme();
            if (event.detail > 0) event.currentTarget.blur();
          }}
          title={`Switch to ${isDark ? "light" : "dark"} mode`}
          type="button"
        >
          <span className="material-symbols-outlined">
            {isDark ? "light_mode" : "dark_mode"}
          </span>
        </button>
      </div>
    </header>
  );
}

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    document: gameDocument,
    game,
    lastPositionScores,
  } = useGameDocument();
  const { currentWorkspace } = useReviewWorkspace();
  const pageTitle =
    currentWorkspace?.label ??
    reviewTitle(gameDocument, game.players, lastPositionScores);
  useEffect(() => {
    document.title = `${pageTitle} | Carcassonne Lab`;
  }, [pageTitle]);
  const linkedLocalPanel = readLinkedLocalPanel(location.search);
  const tournamentBrowseLocation = readTournamentBrowseLocation(
    location.search,
  );
  const tournamentPanelIsActive = tournamentBrowseLocation !== null;
  const rememberedTournamentId = tournamentBrowseLocation?.tournamentId;
  const rememberedEditionId = tournamentBrowseLocation?.editionId;
  const rememberedStageId = tournamentBrowseLocation?.stageId;
  const [localActivePanel, setLocalActivePanel] = useState(
    () => linkedLocalPanel ?? (isMobileViewport() ? "" : "tiles"),
  );
  const [boardRotation, setBoardRotation] = useState(0);
  const activePanel = tournamentPanelIsActive
    ? "tournaments"
    : localActivePanel;

  useEffect(() => {
    if (tournamentPanelIsActive) {
      rememberTournamentBrowseLocation({
        tournamentId: rememberedTournamentId,
        editionId: rememberedEditionId,
        stageId: rememberedStageId,
      });
    }
  }, [
    rememberedEditionId,
    rememberedStageId,
    rememberedTournamentId,
    tournamentPanelIsActive,
  ]);

  const setActivePanel: Dispatch<SetStateAction<string>> = useCallback(
    (update) => {
      const nextPanel =
        typeof update === "function" ? update(activePanel) : update;

      if (nextPanel === "tournaments") {
        setLocalActivePanel("");
        if (!tournamentPanelIsActive) {
          const rememberedLocation =
            readRememberedTournamentBrowseLocation() ?? {};
          navigate({
            pathname: location.pathname,
            search: getTournamentBrowseSearch(
              location.search,
              rememberedLocation,
            ),
          });
        }
        return;
      }

      setLocalActivePanel(nextPanel);
      if (tournamentPanelIsActive || linkedLocalPanel) {
        navigate({
          pathname: location.pathname,
          search: getTournamentBrowseSearch(location.search, null),
        });
      }
    },
    [
      activePanel,
      linkedLocalPanel,
      location.pathname,
      location.search,
      navigate,
      tournamentPanelIsActive,
    ],
  );
  const pointerStartRef = useRef<{
    id: number;
    x: number;
    y: number;
    startedOnBottomBar: boolean;
  } | null>(null);
  const suppressClicksUntilRef = useRef(0);

  useEffect(() => {
    const mobileViewport = window.matchMedia(MOBILE_VIEWPORT_QUERY);

    const handlePointerDown = (event: PointerEvent) => {
      if (!mobileViewport.matches || event.pointerType !== "touch") return;

      const target = event.target;
      const startedOnBottomBar =
        target instanceof Element &&
        Boolean(target.closest(".review_panel .menu, .controls .navigation"));

      pointerStartRef.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        startedOnBottomBar,
      };
    };

    const clearPointer = (event: PointerEvent) => {
      if (pointerStartRef.current?.id === event.pointerId) {
        pointerStartRef.current = null;
      }
    };

    const handlePointerUp = (event: PointerEvent) => {
      const start = pointerStartRef.current;
      if (!start || start.id !== event.pointerId) return;
      pointerStartRef.current = null;

      const action = mobilePanelSwipeAction({
        activePanel,
        deltaX: event.clientX - start.x,
        deltaY: event.clientY - start.y,
        startedOnBottomBar: start.startedOnBottomBar,
      });
      if (!action) return;

      event.preventDefault();
      suppressClicksUntilRef.current = performance.now() + 500;
      setActivePanel(action === "open-tiles" ? "tiles" : "");
    };

    const suppressGestureClick = (event: MouseEvent) => {
      if (performance.now() >= suppressClicksUntilRef.current) return;

      suppressClicksUntilRef.current = 0;
      event.preventDefault();
      event.stopImmediatePropagation();
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("pointerup", handlePointerUp, true);
    document.addEventListener("pointercancel", clearPointer, true);
    document.addEventListener("click", suppressGestureClick, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("pointerup", handlePointerUp, true);
      document.removeEventListener("pointercancel", clearPointer, true);
      document.removeEventListener("click", suppressGestureClick, true);
    };
  }, [activePanel, setActivePanel]);

  const closeMobilePanelFromBoard = useCallback(() => {
    if (!isMobileViewport() || !isMobilePanelDismissible(activePanel)) {
      return false;
    }

    setActivePanel("");
    return true;
  }, [activePanel, setActivePanel]);

  return (
    <ThemeSelector>
      <div className="app-shell">
        <AppHeader
          onRotateBoard={() => setBoardRotation((rotation) => rotation + 90)}
        />
        <div className="app-workspace">
          <ReviewPanel
            activePanel={activePanel}
            onRotateBoard={() => setBoardRotation((rotation) => rotation + 90)}
            setActivePanel={setActivePanel}
          />
          <GamePanel
            boardRotation={boardRotation}
            onBoardTap={closeMobilePanelFromBoard}
          />
        </div>
        <TabletInstallPrompt />
      </div>
    </ThemeSelector>
  );
}

export default App;
