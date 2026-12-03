import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MOVEMENT_PARTS } from "../model/constants";
import type { reviewTimelineTiles } from "../model/reviewTimelineTiles";
import { MOBILE_VIEWPORT_QUERY } from "../responsive";

type Props = {
  tiles: ReturnType<typeof reviewTimelineTiles>;
  position: number;
  lastPosition: number;
  artStyle: string;
  gameIsOver: boolean;
  enabled: boolean;
  onNavigate: (position: number) => void;
  onSwipe: () => void;
  tileStats?: ReactNode;
};

export default function MobileMoveHistory({
  tiles,
  position,
  lastPosition,
  artStyle,
  gameIsOver,
  enabled,
  onNavigate,
  onSwipe,
  tileStats,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const historyId = useId();
  const stripRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<{
    id: number;
    x: number;
    y: number;
    handled: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);
  const visibleTiles = tiles.filter(
    (tile, index) =>
      tile.played || (!gameIsOver && index * MOVEMENT_PARTS <= lastPosition),
  );
  const currentIndex = Math.min(
    Math.floor(position / MOVEMENT_PARTS),
    visibleTiles.length - 1,
  );

  useEffect(() => {
    const viewport = window.matchMedia(MOBILE_VIEWPORT_QUERY);
    const startGesture = (event: PointerEvent) => {
      if (
        !enabled ||
        !viewport.matches ||
        (event.pointerType !== "touch" && event.pointerType !== "pen") ||
        !(event.target instanceof Element) ||
        event.target.closest(".tile-stats") ||
        !event.target.closest(
          ".review_panel .menu, .controls .navigation, .mobile-move-history, .mobile-move-history-handle",
        )
      ) {
        return;
      }
      gestureRef.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        handled: false,
      };
    };
    const moveGesture = (event: PointerEvent) => {
      const start = gestureRef.current;
      if (!start || start.handled || start.id !== event.pointerId) return;
      const deltaY = event.clientY - start.y;
      if (
        Math.abs(deltaY) < 40 ||
        Math.abs(deltaY) < Math.abs(event.clientX - start.x) * 1.2
      ) {
        return;
      }
      start.handled = true;
      onSwipe();
      suppressClickUntilRef.current = performance.now() + 500;
      setIsOpen(deltaY < 0);
    };
    const endGesture = (event: PointerEvent) => {
      if (gestureRef.current?.id === event.pointerId) {
        if (gestureRef.current.handled) {
          suppressClickUntilRef.current = performance.now() + 500;
        }
        gestureRef.current = null;
      }
    };
    const suppressClick = (event: MouseEvent) => {
      if (performance.now() >= suppressClickUntilRef.current) return;
      suppressClickUntilRef.current = 0;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (!enabled || !viewport.matches) return;
      if (isOpen && event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
      } else if (
        event.altKey &&
        event.key === "ArrowUp" &&
        event.target instanceof Element &&
        event.target.closest(".review_panel .menu, .controls .navigation")
      ) {
        event.preventDefault();
        setIsOpen(true);
      }
    };
    const onViewportChange = () => {
      if (!viewport.matches) setIsOpen(false);
    };
    document.addEventListener("pointerdown", startGesture, true);
    document.addEventListener("pointermove", moveGesture, true);
    document.addEventListener("pointerup", endGesture, true);
    document.addEventListener("pointercancel", endGesture, true);
    document.addEventListener("click", suppressClick, true);
    document.addEventListener("keydown", handleKey, true);
    viewport.addEventListener("change", onViewportChange);
    return () => {
      document.removeEventListener("pointerdown", startGesture, true);
      document.removeEventListener("pointermove", moveGesture, true);
      document.removeEventListener("pointerup", endGesture, true);
      document.removeEventListener("pointercancel", endGesture, true);
      document.removeEventListener("click", suppressClick, true);
      document.removeEventListener("keydown", handleKey, true);
      viewport.removeEventListener("change", onViewportChange);
    };
  }, [enabled, isOpen, onSwipe]);

  useEffect(() => {
    if (!isOpen || !enabled) return;
    const strip = stripRef.current;
    const selected = strip?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!strip || !selected) return;
    strip.scrollLeft =
      selected.offsetLeft - (strip.clientWidth - selected.clientWidth) / 2;
  }, [currentIndex, enabled, isOpen, showStats]);

  if (!enabled) return null;

  return (
    <>
      <button
        aria-controls={isOpen ? historyId : undefined}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Hide move history" : "Show move history"}
        className={`mobile-move-history-handle${isOpen ? " is-open" : ""}${tileStats ? " has-views" : ""}${showStats ? " is-stats" : ""}`}
        onClick={() => setIsOpen((current) => !current)}
        title={isOpen ? "Swipe down to hide moves" : "Swipe up to show moves"}
        type="button"
      >
        <span aria-hidden="true" />
      </button>
      {isOpen && (
        <section
          aria-label="Move history"
          className={`mobile-move-history${tileStats ? " has-views" : ""}${showStats ? " is-stats" : ""}`}
          id={historyId}
        >
          {tileStats && (
            <div
              className="mobile-history-views"
              role="group"
              aria-label="Review views"
            >
              <button
                type="button"
                aria-pressed={!showStats}
                onClick={() => setShowStats(false)}
              >
                Tiles
              </button>
              <button
                type="button"
                aria-pressed={showStats}
                onClick={() => setShowStats(true)}
              >
                Tiles stats
              </button>
            </div>
          )}
          {showStats ? (
            tileStats
          ) : (
            <div className="mobile-move-history-strip" ref={stripRef}>
              {visibleTiles.map(({ tile, rotation }, index) => (
                <button
                  aria-current={index === currentIndex ? "step" : undefined}
                  aria-label={`Go to move ${index + 1}`}
                  className="tile-timeline-move"
                  key={index}
                  onClick={() => onNavigate(index * MOVEMENT_PARTS)}
                  type="button"
                >
                  <span
                    aria-hidden="true"
                    className={`tile tile-timeline-art tile${tile.id} ${artStyle}`}
                    style={{
                      transform: `rotate(${rotation * 90}deg)`,
                    }}
                  />
                  <span className="tile-timeline-number">{index + 1}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
