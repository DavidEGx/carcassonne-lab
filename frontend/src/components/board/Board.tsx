import { waitForPageReady } from "../../offlineCache";
import { lazy, Suspense, useContext, useEffect, useRef } from "react";
import { meepleStyleClassName } from "../../meepleStyle";
import { useGameDocument, useGameUi } from "../../state/GameContext";
import { SettingsContext } from "../../state/SettingsContext";
import "./Board.css";
import { isMobileViewport } from "../../responsive";
import Tile from "./Tile";
import Meeple from "./Meeple";
import PlaceHolder from "./PlaceHolder";
import { remainingReviewTiles } from "../../model/remainingReviewTiles";

import createBoardPanzoom, { type BoardPanzoom } from "./createBoardPanzoom";
import useAutoFitBoard from "./useAutoFitBoard";
import { GAME_STATE } from "../../model/constants";
import {
  BOARD_ORIGIN,
  INITIAL_SCALE,
  panAfterViewportResize,
  panToCenterBoardPoint,
  TILE_SIZE,
} from "./boardLayout";
import { useGameActions } from "../../state/useGameActions";
import { HelpContext } from "../../state/HelpContext";
import { isDoubleTap, oneHandZoomScale, TapPosition } from "./oneHandZoom";
import DrawingOverlay from "./DrawingOverlay";
import { createBoardWheelHandler } from "../gameShortcuts";
import useMoveSound from "../../hooks/useMoveSound";

const AiAssistant = lazy(async () => {
  await waitForPageReady();
  try {
    return await import("./AiAssistant");
  } catch {
    // The device may have gone offline before optional caching finished.
    return {
      default: () => (
        <span className="ai-status" role="status">
          AI unavailable
        </span>
      ),
    };
  }
});

function Board({
  boardRotation,
  onBoardTap,
}: {
  boardRotation: number;
  onBoardTap: () => boolean;
}) {
  const { reviewHelp } = useContext(HelpContext);
  const boardRef = useRef<HTMLElement>(null);
  const zoomableAreaRef = useRef<HTMLDivElement>(null);
  const panzoomRef = useRef<BoardPanzoom | null>(null);
  const suppressClicksUntilRef = useRef(0);
  const { game } = useGameDocument();
  const { activeDrawingTool, drawingsVisible, selectedTile } = useGameUi();
  const { settings } = useContext(SettingsContext);
  const { advance, goPreviousMove, goNextMove } = useGameActions();
  const playMoveSound = useMoveSound();
  const moveWheelRef = useRef<(direction: -1 | 1) => void>(() => {});
  useEffect(() => {
    moveWheelRef.current = (direction) => {
      if (direction < 0) goPreviousMove();
      else goNextMove();
      playMoveSound();
    };
  }, [goPreviousMove, goNextMove, playMoveSound]);

  useEffect(() => {
    if (!zoomableAreaRef.current) return;

    const parent = zoomableAreaRef.current.parentElement;
    if (!parent) return;

    const centeredPan = (scale: number) => {
      const parentRect = parent.getBoundingClientRect();
      const boardElement = zoomableAreaRef.current!;
      const tileCenter = BOARD_ORIGIN + TILE_SIZE / 2;
      return panToCenterBoardPoint(
        { x: tileCenter, y: tileCenter },
        parentRect,
        {
          width: boardElement.offsetWidth,
          height: boardElement.offsetHeight,
        },
        scale,
      );
    };

    const initialPan = centeredPan(INITIAL_SCALE);
    const panzoom = createBoardPanzoom(zoomableAreaRef.current, initialPan);
    panzoomRef.current = panzoom;
    let pointerTap: (TapPosition & { id: number; moved: boolean }) | null =
      null;
    let previousTap: TapPosition | null = null;
    let zoomGesture: {
      id: number;
      focalPoint: { clientX: number; clientY: number };
      startScale: number;
      startY: number;
    } | null = null;
    const dragPointers = new Map<
      number,
      { x: number; y: number; moved: boolean }
    >();

    const handlePointerDown = (event: PointerEvent) => {
      if ((event.target as Element).closest(".panzoom-exclude")) return;
      if (dragPointers.size === 0) suppressClicksUntilRef.current = 0;
      dragPointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
        moved: false,
      });
      if (dragPointers.size > 1) {
        for (const pointer of dragPointers.values()) pointer.moved = true;
      }

      if (event.pointerType !== "touch" || !isMobileViewport()) {
        return;
      }

      const currentTap = {
        time: performance.now(),
        x: event.clientX,
        y: event.clientY,
      };

      if (previousTap && isDoubleTap(previousTap, currentTap)) {
        zoomGesture = {
          id: event.pointerId,
          focalPoint: { clientX: event.clientX, clientY: event.clientY },
          startScale: panzoom.getScale(),
          startY: event.clientY,
        };
        previousTap = null;
        pointerTap = null;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }

      previousTap = null;
      pointerTap = {
        ...currentTap,
        id: event.pointerId,
        moved: false,
      };
    };

    const handlePointerMove = (event: PointerEvent) => {
      const pointer = dragPointers.get(event.pointerId);
      if (
        pointer &&
        Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 10
      ) {
        pointer.moved = true;
      }

      if (zoomGesture?.id === event.pointerId) {
        event.preventDefault();
        event.stopImmediatePropagation();
        panzoom.zoomToPoint(
          oneHandZoomScale(
            zoomGesture.startScale,
            event.clientY - zoomGesture.startY,
          ),
          zoomGesture.focalPoint,
        );
        return;
      }

      if (
        pointerTap?.id === event.pointerId &&
        Math.hypot(event.clientX - pointerTap.x, event.clientY - pointerTap.y) >
          10
      ) {
        pointerTap.moved = true;
      }
    };

    const handlePointerUp = (event: PointerEvent) => {
      const pointer = dragPointers.get(event.pointerId);
      if (
        pointer &&
        (pointer.moved ||
          Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 10)
      ) {
        suppressClicksUntilRef.current = performance.now() + 500;
      }
      dragPointers.delete(event.pointerId);

      if (zoomGesture?.id === event.pointerId) {
        zoomGesture = null;
        suppressClicksUntilRef.current = performance.now() + 500;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }

      if (pointerTap?.id !== event.pointerId) return;

      if (!pointerTap.moved && performance.now() - pointerTap.time <= 300) {
        previousTap = {
          time: performance.now(),
          x: event.clientX,
          y: event.clientY,
        };
      }
      pointerTap = null;
    };

    const handlePointerCancel = (event: PointerEvent) => {
      if (dragPointers.delete(event.pointerId)) {
        suppressClicksUntilRef.current = performance.now() + 500;
      }
      if (zoomGesture?.id === event.pointerId) zoomGesture = null;
      if (pointerTap?.id === event.pointerId) pointerTap = null;
    };

    let previousViewport = parent.getBoundingClientRect();
    const viewportObserver = new ResizeObserver(([entry]) => {
      const nextViewport = entry.contentRect;
      // The initial observation is not a resize. Avoid queuing a pan that
      // could overwrite the initial Auto-fit transform.
      if (
        !panzoom.isReady() ||
        (nextViewport.width === previousViewport.width &&
          nextViewport.height === previousViewport.height)
      )
        return;
      const nextPan = panAfterViewportResize(
        panzoom.getPan(),
        previousViewport,
        nextViewport,
        panzoom.getScale(),
      );

      previousViewport = nextViewport;
      panzoom.pan(nextPan.x, nextPan.y, { animate: false, force: true });
    });

    const handleWheel = createBoardWheelHandler(
      (direction) => moveWheelRef.current(direction),
      (event) => panzoom.zoomWithWheel(event),
    );
    parent.addEventListener("wheel", handleWheel, { passive: false });
    parent.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("pointermove", handlePointerMove, {
      capture: true,
      passive: false,
    });
    document.addEventListener("pointerup", handlePointerUp, {
      capture: true,
      passive: false,
    });
    document.addEventListener("pointercancel", handlePointerCancel, true);
    viewportObserver.observe(parent);

    return () => {
      parent.removeEventListener("wheel", handleWheel);
      parent.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("pointermove", handlePointerMove, true);
      document.removeEventListener("pointerup", handlePointerUp, true);
      document.removeEventListener("pointercancel", handlePointerCancel, true);
      viewportObserver.disconnect();
      panzoomRef.current = null;
      panzoom.destroy();
    };
  }, []);

  useAutoFitBoard(
    boardRef,
    zoomableAreaRef,
    panzoomRef,
    settings.autoFitBoard,
    settings.autoFitMargin,
  );

  const style: { backgroundImage?: string } = {};
  if (settings.background) {
    style.backgroundImage = `url("${settings.background}")`;
  }

  const handleRightClick = (e: React.MouseEvent) => {
    if (
      game.state === GAME_STATE.EXPECTING_MEEPLE ||
      game.state === GAME_STATE.SCORING
    ) {
      advance();
    }

    e.preventDefault();
    return false;
  };
  const handleBoardClickCapture = (event: React.MouseEvent) => {
    if ((event.target as Element).closest(".ai-confirm")) return;
    if (performance.now() < suppressClicksUntilRef.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (drawingsVisible && activeDrawingTool) return;
    if (!onBoardTap()) return;

    event.preventDefault();
    event.stopPropagation();
  };
  const floatingTileIsVisible =
    !(drawingsVisible && activeDrawingTool) &&
    selectedTile &&
    selectedTile.col === null &&
    selectedTile.row === null;

  return (
    <main
      ref={boardRef}
      className={`board ${meepleStyleClassName(settings.meeple_style)}`}
      style={style}
      onContextMenu={handleRightClick}
      onClickCapture={handleBoardClickCapture}
      onPointerDownCapture={(event) => {
        if (
          document.activeElement instanceof HTMLElement &&
          !event.currentTarget.contains(document.activeElement)
        ) {
          document.activeElement.blur();
        }
      }}
    >
      <div className="board-zoom-layer" ref={zoomableAreaRef}>
        <div
          className="board-rotation-layer"
          style={
            {
              transform: `rotate(${boardRotation}deg)`,
              "--board-counter-rotation": `${-boardRotation}deg`,
            } as React.CSSProperties
          }
        >
          <Tiles boardRotation={boardRotation}></Tiles>
          <MeepleLayer />
          {reviewHelp.ai_assistant && (
            <Suspense fallback={null}>
              <AiAssistant board={boardRef} />
            </Suspense>
          )}
          <DrawingOverlay />
        </div>
      </div>
      {floatingTileIsVisible && (
        <FloatingTile
          boardRef={boardRef}
          className={`tile floating-tile ${settings.art_style} tile${selectedTile.tile.id}`}
          rotation={boardRotation + 90 * (selectedTile.rotation ?? 0)}
          borderColor={`var(--${game.activePlayer.color}-player-color, ${game.activePlayer.color})`}
        />
      )}
    </main>
  );
}

function MeepleLayer() {
  const { game } = useGameDocument();

  return (
    <div className="meeple-layer">
      {game.board.movements.map(({ placedTile, col, row }, index) => {
        const tileId = `tile${placedTile.rotatedTile.tile.id}`;
        const rotation = `rotation_${placedTile.rotatedTile.rotation}`;

        return (
          <div
            className={`tile-container ${rotation}`}
            key={`meeple-${index}`}
            style={{
              top: `${BOARD_ORIGIN + row * TILE_SIZE}px`,
              left: `${BOARD_ORIGIN + col * TILE_SIZE}px`,
            }}
          >
            <span
              aria-hidden="true"
              className={`tile meeple-position-reference ${tileId}`}
            />
            <Meeple
              position={placedTile.meeple?.position ?? 0}
              type={placedTile.meepleType}
              color={placedTile.meeple?.meeple.player.color ?? ""}
              outfit={placedTile.meeple?.meeple.player.outfit}
              scored={placedTile.meeple?.scored ?? false}
            />
          </div>
        );
      })}
    </div>
  );
}

function FloatingTile({
  boardRef,
  className,
  rotation,
  borderColor,
}: {
  boardRef: React.RefObject<HTMLElement | null>;
  className: string;
  rotation: number;
  borderColor: string;
}) {
  const tileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const board = boardRef.current;
    const tile = tileRef.current;
    if (!board || !tile) return;

    let animationFrame: number | null = null;
    let nextX = 0;
    let nextY = 0;

    const updatePosition = () => {
      animationFrame = null;
      tile.style.setProperty("--floating-tile-x", `${nextX}px`);
      tile.style.setProperty("--floating-tile-y", `${nextY}px`);
      tile.style.visibility = "visible";
    };
    const handleMouseMove = (event: MouseEvent) => {
      nextX = event.clientX;
      nextY = event.clientY;
      if (animationFrame === null) {
        animationFrame = requestAnimationFrame(updatePosition);
      }
    };
    const handleMouseLeave = () => {
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }
      tile.style.visibility = "hidden";
    };

    board.addEventListener("mousemove", handleMouseMove);
    board.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      board.removeEventListener("mousemove", handleMouseMove);
      board.removeEventListener("mouseleave", handleMouseLeave);
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    };
  }, [boardRef]);

  return (
    <div
      ref={tileRef}
      className={className}
      style={
        {
          "--floating-tile-border-color": borderColor,
          "--floating-tile-rotation": `${rotation}deg`,
        } as React.CSSProperties
      }
    />
  );
}

function Tiles({ boardRotation }: { boardRotation: number }) {
  const { game } = useGameDocument();
  const { drawingsVisible, moveRatings, setMoveRating } = useGameUi();
  const { placeMeeple, confirmTilePlacement, moveSelectedTileToPlaceholder } =
    useGameActions();
  const { reviewHelp } = useContext(HelpContext);
  const availableTiles =
    reviewHelp.placeholder_count || reviewHelp.highlight_dead_placeholders
      ? remainingReviewTiles(game)
      : [];

  const color = game.activePlayer.color;

  return (
    <>
      {game.board.movements.map((movement, i) => {
        const isLast = i === game.board.movements.length - 1;
        const isPlayersLastTile =
          reviewHelp.last_played_borders &&
          i > 0 &&
          i >= game.board.movements.length - game.players.length;
        const lastPlayedByColor = isPlayersLastTile
          ? game.players[(i - 1) % game.players.length].color
          : undefined;
        const moveRating = moveRatings[i - 1];
        const moveIndex = i - 1;
        if (isLast && game.state === GAME_STATE.EXPECTING_MEEPLE) {
          return (
            <Tile
              key={`tile-${i}`}
              tileId={movement.placedTile.rotatedTile.tile.id}
              rotation={movement.placedTile.rotatedTile.rotation}
              col={movement.col}
              row={movement.row}
              availableSpots={game.availableMeepleSpots}
              color={color}
              lastPlayedByColor={lastPlayedByColor}
              drawingsVisible={drawingsVisible}
              moveIndex={moveIndex}
              moveRating={moveRating}
              setMoveRating={setMoveRating}
              onPlaceMeeple={placeMeeple}
            />
          );
        } else {
          return (
            <Tile
              key={`tile-${i}`}
              tileId={movement.placedTile.rotatedTile.tile.id}
              rotation={movement.placedTile.rotatedTile.rotation}
              col={movement.col}
              row={movement.row}
              color=""
              lastPlayedByColor={lastPlayedByColor}
              drawingsVisible={drawingsVisible}
              moveIndex={moveIndex}
              moveRating={moveRating}
              setMoveRating={setMoveRating}
            />
          );
        }
      })}
      {game.board.placeholders.map((placeholder, i) => (
        <PlaceHolder
          key={`placeholder-${i}`}
          {...placeholder}
          boardRotation={boardRotation}
          availableTiles={availableTiles}
          confirmTilePlacement={confirmTilePlacement}
          moveSelectedTileToPlaceholder={moveSelectedTileToPlaceholder}
        ></PlaceHolder>
      ))}
    </>
  );
}

export default Board;
