import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import "./NavigationPanel.css";
import { useGameDocument, useGameUi } from "../state/GameContext";
import { GAME_STATE, MOVEMENT_PARTS } from "../model/constants";
import {
  moveReviewPosition,
  reviewMovementNumber,
  reviewMovementPosition,
} from "../model/ReviewNavigation";
import { useGameActions } from "../state/useGameActions";
import useMoveSound from "../hooks/useMoveSound";
import useMoveShortcutLabels from "../hooks/useMoveShortcutLabels";
import { SettingsContext } from "../state/SettingsContext";
import { getTurnTileSelection } from "./turnTileSelection";
import ScoreGraph from "./ScoreGraph";
import TileStats from "./TileStats";
import MobileMoveHistory from "./MobileMoveHistory";
import { reviewTimelineTiles } from "../model/reviewTimelineTiles";

import { useReviewWorkspace } from "../state/ReviewWorkspaceContext";
import {
  fullMoveShortcutDirection,
  gameShortcutsBlocked,
} from "./gameShortcuts";

const HOLD_START_DELAY_MS = 300;
const HOLD_REPEAT_INTERVAL_MS = 140;

function Navigation() {
  const { document: gameDocument, game, scoreHistory } = useGameDocument();
  const { activeDrawingTool, isEditingPlacement, selectedTile } = useGameUi();
  const { toggleOriginalLine } = useReviewWorkspace();
  const { settings, setSettings } = useContext(SettingsContext);
  const playMoveSound = useMoveSound();
  const moveShortcutLabels = useMoveShortcutLabels();
  const {
    advance,
    cancelTilePlacement,
    confirmTilePlacement,
    discardTile,
    goBack,
    goFirst,
    goLast,
    goNext,
    goNextMove,
    goPreviousMove,
    goToPosition,
    lastPosition,
    pos,
    rotateSelectedTile,
    selectTile,
  } = useGameActions();
  const selectedTileIsPlaceable =
    !!selectedTile &&
    selectedTile.col !== null &&
    selectedTile.row !== null &&
    game.board.canPlaceTile({
      tile: selectedTile.tile,
      rotation: selectedTile.rotation ?? 0,
      col: selectedTile.col,
      row: selectedTile.row,
    });
  const selectedTileCanBePlacedAnywhere =
    !!selectedTile && game.board.canPlaceTileAnywhere(selectedTile.tile);
  const drawnTile =
    game.state === GAME_STATE.EXPECTING_TILE ? game.stack.tiles[0] : undefined;
  const { isAlternative: selectedTileIsAlternative, tile: turnTile } =
    getTurnTileSelection(drawnTile, selectedTile);
  const shouldDiscardTile =
    pos % MOVEMENT_PARTS === 0 &&
    !!selectedTile &&
    !selectedTileCanBePlacedAnywhere;
  const gameIsOver = game.state === GAME_STATE.GAME_OVER;
  const actionTitle = selectedTileIsAlternative
    ? "Place alternative tile and fork game (right-click selected tile or Enter)"
    : "Confirm tile placement (right-click selected tile or Enter)";
  const actionIsDisabled =
    pos % MOVEMENT_PARTS === 0 &&
    (gameIsOver || (!shouldDiscardTile && !selectedTileIsPlaceable));
  const tileIsBeingPositioned =
    isEditingPlacement &&
    pos % MOVEMENT_PARTS === 0 &&
    !!selectedTile &&
    selectedTile.col !== null &&
    selectedTile.row !== null;
  const tileIsAwaitingMeeple =
    isEditingPlacement &&
    pos % MOVEMENT_PARTS === 1 &&
    game.state === GAME_STATE.EXPECTING_MEEPLE;
  const showPlacementActions = tileIsBeingPositioned || tileIsAwaitingMeeple;
  const showBottomActions = showPlacementActions || shouldDiscardTile;
  const turnTileClass = turnTile
    ? `tile tile${turnTile.id} ${settings.art_style}`
    : "turn-tile--inactive";
  const reviewProgress =
    lastPosition > 0 ? Math.min(100, (pos / lastPosition) * 100) : 0;
  const timelineView = settings.tileTimelineView;
  const isTimelineOpen = timelineView !== "closed";
  const { stack, movements, discardPositions } = gameDocument;
  const timelineTiles = useMemo(
    () => reviewTimelineTiles({ stack, movements, discardPositions }),
    [stack, movements, discardPositions],
  );
  const currentTileIndex = Math.ceil(pos / MOVEMENT_PARTS) - 1;
  const timelineRef = useRef<HTMLDivElement>(null);
  const openToggleRef = useRef<HTMLButtonElement>(null);
  const singleRowButtonRef = useRef<HTMLButtonElement>(null);
  const focusViewButtonOnOpenRef = useRef(false);
  const focusOpenToggleOnCloseRef = useRef(false);
  const timelineDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    dragged: boolean;
  } | null>(null);
  const suppressTimelineClickUntilRef = useRef(0);
  const [isTimelineDragging, setIsTimelineDragging] = useState(false);
  const holdRepeatRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);
  const reviewPositionRef = useRef(pos);
  const renderedPositionRef = useRef(pos);

  const stopHoldNavigation = useCallback(() => {
    if (holdRepeatRef.current !== null) {
      window.cancelAnimationFrame(holdRepeatRef.current);
      holdRepeatRef.current = null;
    }
  }, []);

  const startHoldNavigation = useCallback(
    (move: () => boolean) => {
      stopHoldNavigation();
      holdTriggeredRef.current = false;
      let nextMoveAt = performance.now() + HOLD_START_DELAY_MS;
      let moveCount = 0;

      const repeatMove = (timestamp: number) => {
        // Wait for the requested position to commit before requesting another
        // move, so React cannot batch away intermediate replay positions.
        if (
          timestamp >= nextMoveAt &&
          renderedPositionRef.current === reviewPositionRef.current
        ) {
          holdTriggeredRef.current = true;
          if (!move()) {
            stopHoldNavigation();
            return;
          }
          moveCount += 1;
          const speedMultiplier =
            moveCount >= 10 ? 1.4 : moveCount >= 5 ? 1.1 : 1;
          nextMoveAt = timestamp + HOLD_REPEAT_INTERVAL_MS / speedMultiplier;
        }
        holdRepeatRef.current = window.requestAnimationFrame(repeatMove);
      };

      holdRepeatRef.current = window.requestAnimationFrame(repeatMove);
    },
    [stopHoldNavigation],
  );

  const handleHoldClick = useCallback((move: () => void) => {
    if (holdTriggeredRef.current) {
      holdTriggeredRef.current = false;
      return;
    }

    move();
  }, []);

  const moveReview = useCallback(
    (direction: -1 | 1, step = 1) => {
      const clampedPosition = moveReviewPosition(
        reviewPositionRef.current,
        direction,
        step,
        lastPosition,
      );
      if (clampedPosition === reviewPositionRef.current) return false;

      reviewPositionRef.current = clampedPosition;
      goToPosition(clampedPosition, { flushSync: step === MOVEMENT_PARTS });
      playMoveSound();
      return true;
    },
    [goToPosition, lastPosition, playMoveSound],
  );

  useEffect(() => {
    reviewPositionRef.current = pos;
    renderedPositionRef.current = pos;
  }, [pos]);

  const handleGoTo = useCallback(() => {
    const position = reviewMovementPosition(prompt("Move number:"));
    if (position === null) return;
    goToPosition(position);
  }, [goToPosition]);

  const handleEnter = useCallback(() => {
    if (pos % MOVEMENT_PARTS === 0) {
      if (shouldDiscardTile) return discardTile();
      return confirmTilePlacement();
    }

    return advance();
  }, [advance, confirmTilePlacement, discardTile, pos, shouldDiscardTile]);

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        gameShortcutsBlocked(event.target, event.key)
      )
        return;
      const moveDirection = fullMoveShortcutDirection(event);
      if (moveDirection !== null) {
        if (moveDirection < 0) goPreviousMove();
        else goNextMove();
        playMoveSound();
        event.preventDefault();
        return;
      }
      switch (event.key) {
        case "Backspace":
          if (!event.repeat && toggleOriginalLine()) event.preventDefault();
          return;
        case "Escape":
          if (event.repeat || activeDrawingTool) return;
          if (showPlacementActions && cancelTilePlacement()) {
            event.preventDefault();
            return;
          }
          if (isTimelineOpen) {
            event.preventDefault();
            focusOpenToggleOnCloseRef.current = true;
            setSettings((current) => ({
              ...current,
              tileTimelineView: "closed",
            }));
          }
          return;
        case "Home":
          goFirst();
          break;
        case "ArrowLeft":
          goBack(1);
          playMoveSound();
          break;
        case "j":
          handleGoTo();
          break;
        case "Enter":
          if (
            event.target instanceof Element &&
            (event.target.closest(
              "button, a, input, select, textarea, [contenteditable='true']",
            ) ||
              (event.target instanceof HTMLElement &&
                event.target.isContentEditable))
          ) {
            return;
          }
          handleEnter();
          break;
        case "ArrowRight":
          goNext(1);
          playMoveSound();
          break;
        case "End":
          goLast();
          break;
        case " ":
          rotateSelectedTile();
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    document.addEventListener("keydown", handleKeyPress);

    return () => {
      document.removeEventListener("keydown", handleKeyPress);
    };
  }, [
    activeDrawingTool,
    cancelTilePlacement,
    showPlacementActions,
    isTimelineOpen,
    setSettings,
    toggleOriginalLine,
    handleEnter,
    handleGoTo,
    goBack,
    goFirst,
    goLast,
    goNext,
    goNextMove,
    goPreviousMove,
    playMoveSound,
    rotateSelectedTile,
  ]);

  useEffect(() => stopHoldNavigation, [stopHoldNavigation]);

  useEffect(() => {
    if (isTimelineOpen && focusViewButtonOnOpenRef.current) {
      singleRowButtonRef.current?.focus();
      focusViewButtonOnOpenRef.current = false;
    } else if (!isTimelineOpen && focusOpenToggleOnCloseRef.current) {
      openToggleRef.current?.focus();
      focusOpenToggleOnCloseRef.current = false;
    }
  }, [isTimelineOpen]);

  useEffect(() => {
    if (!isTimelineOpen || !timelineRef.current) return;

    const timeline = timelineRef.current;
    const currentTile = timeline.querySelector<HTMLElement>(
      '[aria-current="step"]',
    );
    if (!currentTile) {
      timeline.scrollLeft = 0;
      return;
    }

    timeline.scrollLeft =
      currentTile.offsetLeft -
      (timeline.clientWidth - currentTile.clientWidth) / 2;
  }, [currentTileIndex, isTimelineOpen, timelineView, showBottomActions]);

  useEffect(() => {
    if (!isTimelineOpen || !timelineRef.current) return;

    const timeline = timelineRef.current;
    const handleWheel = (event: WheelEvent) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
      ) {
        return;
      }

      const multiplier =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? timeline.clientWidth
            : 1;
      const delta = event.deltaY * multiplier;
      const maxScrollLeft = timeline.scrollWidth - timeline.clientWidth;
      if (
        maxScrollLeft <= 0 ||
        (delta > 0 && timeline.scrollLeft >= maxScrollLeft - 1) ||
        (delta < 0 && timeline.scrollLeft <= 0)
      ) {
        return;
      }

      event.preventDefault();
      timeline.scrollLeft += delta;
    };

    timeline.addEventListener("wheel", handleWheel, { passive: false });
    return () => timeline.removeEventListener("wheel", handleWheel);
  }, [isTimelineOpen, showBottomActions, timelineView]);

  const endTimelineDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = timelineDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.dragged) {
      suppressTimelineClickUntilRef.current = performance.now() + 100;
    }
    timelineDragRef.current = null;
    setIsTimelineDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const renderTimelineMove = (
    { tile, rotation, position, played }: (typeof timelineTiles)[number],
    index: number,
  ) => (
    <button
      aria-current={index === currentTileIndex ? "step" : undefined}
      aria-label={
        played ? `Go to move ${index + 1}` : `Move ${index + 1}, not played`
      }
      className={`tile-timeline-move${played ? "" : " is-upcoming"}`}
      disabled={!played}
      key={index}
      onClick={
        played
          ? () => {
              goToPosition(position);
              playMoveSound();
            }
          : undefined
      }
      title={
        played
          ? `Go to move ${index + 1}`
          : `Move ${index + 1} has not been played`
      }
      type="button"
    >
      <span
        aria-hidden="true"
        className={`tile tile-timeline-art tile${tile.id} ${settings.art_style}`}
        style={{
          transform: `rotate(${rotation * 90}deg)`,
        }}
      />
      <span className="tile-timeline-number">{index + 1}</span>
    </button>
  );

  const timeline =
    timelineView === "stats" ? (
      <div
        className="tile-timeline tile-timeline--stats"
        id="review-tile-timeline"
      >
        <TileStats document={gameDocument} position={pos} />
      </div>
    ) : timelineView === "scores" ? (
      <div
        className="tile-timeline tile-timeline--scores"
        id="review-tile-timeline"
      >
        <ScoreGraph
          players={gameDocument.players}
          scores={scoreHistory}
          position={pos}
          onNavigate={(position) => {
            goToPosition(position);
            playMoveSound();
          }}
        />
      </div>
    ) : isTimelineOpen ? (
      <div
        aria-label="Recorded move tiles"
        className={`tile-timeline tile-timeline--${timelineView}${isTimelineDragging ? " is-dragging" : ""}`}
        id="review-tile-timeline"
        onClickCapture={(event) => {
          if (
            event.detail > 0 &&
            performance.now() < suppressTimelineClickUntilRef.current
          ) {
            suppressTimelineClickUntilRef.current = 0;
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onLostPointerCapture={endTimelineDrag}
        onPointerCancel={endTimelineDrag}
        onPointerDown={(event) => {
          if (
            event.pointerType === "touch" ||
            event.button !== 0 ||
            timelineDragRef.current !== null ||
            event.currentTarget.scrollWidth <= event.currentTarget.clientWidth
          ) {
            return;
          }

          timelineDragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            startScrollLeft: event.currentTarget.scrollLeft,
            dragged: false,
          };
        }}
        onPointerLeave={(event) => {
          if (
            timelineDragRef.current?.pointerId === event.pointerId &&
            !timelineDragRef.current.dragged
          ) {
            timelineDragRef.current = null;
          }
        }}
        onPointerMove={(event) => {
          const drag = timelineDragRef.current;
          if (!drag || drag.pointerId !== event.pointerId) return;

          const distanceX = event.clientX - drag.startX;
          if (!drag.dragged) {
            if (
              Math.abs(distanceX) < 6 ||
              Math.abs(distanceX) < Math.abs(event.clientY - drag.startY)
            ) {
              return;
            }

            drag.dragged = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            setIsTimelineDragging(true);
          }

          event.preventDefault();
          event.currentTarget.scrollLeft = drag.startScrollLeft - distanceX;
        }}
        onPointerUp={endTimelineDrag}
        ref={timelineRef}
        role="group"
      >
        {timelineView === "single"
          ? timelineTiles.map(renderTimelineMove)
          : game.players.map((player, playerIndex) => (
              <div
                aria-label={`${player.name} moves`}
                className="tile-timeline-row"
                key={playerIndex}
                role="group"
              >
                <span
                  aria-hidden="true"
                  className={`tile-timeline-player ${player.color}`}
                  title={player.name}
                />
                {timelineTiles.map((move, index) =>
                  index % game.players.length === playerIndex
                    ? renderTimelineMove(move, index)
                    : null,
                )}
              </div>
            ))}
      </div>
    ) : null;

  return (
    <nav className="controls">
      <MobileMoveHistory
        tiles={timelineTiles}
        position={pos}
        lastPosition={lastPosition}
        artStyle={settings.art_style}
        gameIsOver={gameIsOver}
        enabled={!showBottomActions && !selectedTileIsAlternative}
        onNavigate={(position) => {
          goToPosition(position);
          playMoveSound();
        }}
        onSwipe={stopHoldNavigation}
        tileStats={<TileStats document={gameDocument} position={pos} />}
      />
      <div className={`turn-panel ${game.activePlayer.color}`}>
        <div
          className={`turn-tile ${turnTileClass}${selectedTileIsAlternative ? " turn-tile--alternative" : ""}`}
        >
          {!turnTile && (
            <span className="material-symbols-outlined" aria-hidden="true">
              {gameIsOver
                ? "flag"
                : game.state === GAME_STATE.EXPECTING_MEEPLE
                  ? "person_pin_circle"
                  : "social_leaderboard"}
            </span>
          )}
          <span className="turn-tile-label">
            {turnTile
              ? selectedTileIsAlternative
                ? "Alt tile"
                : "Current tile"
              : "Current step"}
          </span>
          {selectedTileIsAlternative && drawnTile && (
            <button
              aria-label="Use originally drawn tile"
              className="turn-tile-reset"
              onClick={() => selectTile(drawnTile)}
              title="Use originally drawn tile"
              type="button"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>
      </div>
      <div
        className={`review-navigation-dock${isTimelineOpen ? " is-expanded" : ""}`}
      >
        <div
          className={`navigation${showBottomActions ? " placement-actions" : ""}`}
        >
          {showPlacementActions ? (
            <>
              <button
                aria-label="Cancel tile placement"
                className="placement-action placement-action-cancel"
                onClick={cancelTilePlacement}
                title="Cancel tile placement (Esc)"
                aria-keyshortcuts="Escape"
                type="button"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
                <span>Cancel</span>
              </button>
              <button
                aria-label={
                  tileIsAwaitingMeeple
                    ? "Skip meeple"
                    : selectedTileIsAlternative
                      ? "Place alternative tile and fork game"
                      : "Confirm tile placement"
                }
                className="placement-action placement-action-confirm"
                disabled={!tileIsAwaitingMeeple && actionIsDisabled}
                onClick={handleEnter}
                title={
                  tileIsAwaitingMeeple ? "Skip meeple (Enter)" : actionTitle
                }
                type="button"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {tileIsAwaitingMeeple ? "arrow_forward" : "check"}
                </span>
                <span>
                  {tileIsAwaitingMeeple
                    ? "Skip Meeple"
                    : selectedTileIsAlternative
                      ? "Place & Fork"
                      : "Place Tile"}
                </span>
              </button>
            </>
          ) : shouldDiscardTile ? (
            <button
              aria-label="Discard tile"
              className="placement-action placement-action-cancel"
              onClick={handleEnter}
              title="Discard tile (Enter)"
              type="button"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                delete
              </span>
              <span>Discard Tile</span>
            </button>
          ) : (
            <>
              <button
                aria-label="First move"
                className="edge-control"
                disabled={pos <= 0}
                type="button"
                title="First move"
                onClick={goFirst}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  first_page
                </span>
              </button>
              <button
                aria-label="Previous move"
                disabled={pos <= 0}
                type="button"
                title={`Previous move. Hold to rewind. Left arrow: previous action. Page Up / ${moveShortcutLabels.previous ?? "Z / Y / W"}: previous full move.`}
                onClick={() => handleHoldClick(() => moveReview(-1))}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  startHoldNavigation(() => moveReview(-1, MOVEMENT_PARTS));
                }}
                onPointerLeave={stopHoldNavigation}
                onPointerCancel={stopHoldNavigation}
                onPointerUp={stopHoldNavigation}
                onLostPointerCapture={stopHoldNavigation}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  navigate_before
                </span>
              </button>

              <label className="review-progress">
                <span className="review-progress-label">
                  <span>
                    Move <strong>{reviewMovementNumber(pos)}</strong>
                  </span>
                  <small>of {reviewMovementNumber(lastPosition)}</small>
                </span>
                <input
                  aria-label="Review position"
                  aria-valuetext={`Move ${reviewMovementNumber(pos)} of ${reviewMovementNumber(lastPosition)}`}
                  max={lastPosition}
                  min="0"
                  onChange={(event) => goToPosition(Number(event.target.value))}
                  style={
                    {
                      "--review-progress": `${reviewProgress}%`,
                    } as React.CSSProperties
                  }
                  type="range"
                  value={pos}
                />
              </label>
              {timeline}

              <button
                aria-label="Next move"
                disabled={pos >= lastPosition}
                type="button"
                title={`Next move. Hold to replay. Right arrow: next action. ${moveShortcutLabels.next} / Page Down: next full move.`}
                onClick={() => handleHoldClick(() => moveReview(1))}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  startHoldNavigation(() => moveReview(1, MOVEMENT_PARTS));
                }}
                onPointerLeave={stopHoldNavigation}
                onPointerCancel={stopHoldNavigation}
                onPointerUp={stopHoldNavigation}
                onLostPointerCapture={stopHoldNavigation}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  navigate_next
                </span>
              </button>
              <button
                aria-label="Last move"
                className="edge-control"
                disabled={pos >= lastPosition}
                type="button"
                title="Last move"
                onClick={goLast}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  last_page
                </span>
              </button>
            </>
          )}
        </div>
        <>
          {!isTimelineOpen && (
            <button
              aria-expanded="false"
              aria-label="Show move tiles"
              className="tile-timeline-toggle"
              onClick={(event) => {
                focusViewButtonOnOpenRef.current = event.detail === 0;
                setSettings((current) => ({
                  ...current,
                  tileTimelineView: "single",
                }));
              }}
              title="Show move tiles"
              ref={openToggleRef}
              type="button"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                chevron_right
              </span>
            </button>
          )}
          {showBottomActions && timeline}
          {isTimelineOpen && (
            <div
              className="tile-timeline-footer"
              role="group"
              aria-label="Review views"
            >
              <button
                aria-controls="review-tile-timeline"
                aria-label="Show tiles in one row"
                aria-pressed={timelineView === "single"}
                className="tile-timeline-toggle tile-timeline-view-button"
                onClick={() =>
                  setSettings((current) =>
                    current.tileTimelineView === "single"
                      ? current
                      : { ...current, tileTimelineView: "single" },
                  )
                }
                title="Show tiles in one row"
                ref={singleRowButtonRef}
                type="button"
              >
                <svg
                  aria-hidden="true"
                  className="tile-timeline-layout-icon"
                  viewBox="0 0 28 20"
                >
                  <rect x="2" y="6" width="7" height="8" rx="1" />
                  <rect x="11" y="6" width="7" height="8" rx="1" />
                  <rect x="20" y="6" width="7" height="8" rx="1" />
                </svg>
              </button>
              <button
                aria-controls="review-tile-timeline"
                aria-label="Show tiles by player"
                aria-pressed={timelineView === "players"}
                className="tile-timeline-toggle tile-timeline-view-button"
                onClick={() =>
                  setSettings((current) =>
                    current.tileTimelineView === "players"
                      ? current
                      : {
                          ...current,
                          tileTimelineView: "players",
                        },
                  )
                }
                title="Show tiles by player"
                type="button"
              >
                <svg
                  aria-hidden="true"
                  className="tile-timeline-layout-icon"
                  viewBox="0 0 28 20"
                >
                  <circle cx="3.5" cy="5" r="2" />
                  <circle cx="3.5" cy="15" r="2" />
                  <rect x="8" y="2" width="5" height="6" rx="1" />
                  <rect x="15" y="2" width="5" height="6" rx="1" />
                  <rect x="22" y="2" width="5" height="6" rx="1" />
                  <rect x="8" y="12" width="5" height="6" rx="1" />
                  <rect x="15" y="12" width="5" height="6" rx="1" />
                  <rect x="22" y="12" width="5" height="6" rx="1" />
                </svg>
              </button>
              <button
                aria-controls="review-tile-timeline"
                aria-label="Show score graph"
                aria-pressed={timelineView === "scores"}
                className="tile-timeline-toggle tile-timeline-view-button"
                onClick={() =>
                  setSettings((current) =>
                    current.tileTimelineView === "scores"
                      ? current
                      : {
                          ...current,
                          tileTimelineView: "scores",
                        },
                  )
                }
                title="Show score graph"
                type="button"
              >
                <svg
                  aria-hidden="true"
                  className="tile-timeline-layout-icon"
                  viewBox="0 0 28 20"
                >
                  <path
                    d="M3 2v15h23"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="m5 13 5-4 5 2 9-8M5 15l5-2 5 1 9-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </button>
              <button
                aria-controls="review-tile-timeline"
                aria-label="Show tiles stats"
                aria-pressed={timelineView === "stats"}
                className="tile-timeline-toggle tile-timeline-view-button"
                onClick={() =>
                  setSettings((current) => ({
                    ...current,
                    tileTimelineView: "stats",
                  }))
                }
                title="Tiles stats"
                type="button"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  dataset
                </span>
              </button>
              <button
                aria-label="Hide review timeline"
                className="tile-timeline-toggle tile-timeline-collapse-toggle"
                onClick={(event) => {
                  focusOpenToggleOnCloseRef.current = event.detail === 0;
                  setSettings((current) => ({
                    ...current,
                    tileTimelineView: "closed",
                  }));
                }}
                title="Hide review timeline (Esc)"
                aria-keyshortcuts="Escape"
                type="button"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            </div>
          )}
        </>
      </div>
    </nav>
  );
}

export default Navigation;
