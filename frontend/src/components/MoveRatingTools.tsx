import { useEffect } from "react";
import { useGameDocument, useGameUi } from "../state/GameContext";
import {
  currentMoveIndex,
  MOVE_RATING_DRAG_TYPE,
  MOVE_RATINGS,
  MOVE_RATING_SHORTCUTS,
  moveRatingForShortcut,
  toggleMoveRating,
} from "./moveRatings";
import HandDrawnRatingMark from "./HandDrawnRatingMark";
import "./MoveRatingTools.css";
import { isMobileViewport } from "../responsive";

const RATING_LABELS = {
  terrible: "Terrible",
  bad: "Bad",
  questionable: "Questionable",
  great: "Great",
} as const;

const RATING_SHORTCUTS = Object.fromEntries(
  Object.entries(MOVE_RATING_SHORTCUTS).map(([shortcut, rating]) => [
    rating,
    shortcut,
  ]),
) as Record<(typeof MOVE_RATINGS)[number], string>;

function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.matches("input, textarea, select") || target.isContentEditable)
  );
}

function MoveRatingTools({ isVisible }: { isVisible: boolean }) {
  const { replay } = useGameDocument();
  const { drawingsVisible, moveRatings, setMoveRating } = useGameUi();
  const moveIndex = currentMoveIndex(replay.currentPosition);
  const currentRating = moveIndex === null ? undefined : moveRatings[moveIndex];

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        !drawingsVisible ||
        moveIndex === null ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        isTypingTarget(event.target) ||
        isMobileViewport()
      ) {
        return;
      }

      const rating = moveRatingForShortcut(event.key);
      if (!rating) return;

      event.preventDefault();
      setMoveRating(moveIndex, toggleMoveRating(currentRating, rating));
    };

    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, [currentRating, drawingsVisible, moveIndex, setMoveRating]);

  useEffect(
    () => () => {
      document.documentElement.classList.remove("is-dragging-move-rating");
    },
    [],
  );

  return (
    <div
      aria-hidden={!isVisible}
      aria-labelledby="move-rating-tools-label"
      className={`move-rating-tools${isVisible ? "" : " is-hidden"}`}
    >
      <h2 className="markup-section-label" id="move-rating-tools-label">
        Move ratings
      </h2>
      {MOVE_RATINGS.map((rating) => {
        const isSelected = currentRating === rating;
        const label = RATING_LABELS[rating];
        const shortcut = RATING_SHORTCUTS[rating];
        const instruction = `Click to highlight last move as ${label.toLowerCase()} (${shortcut}). Drag onto a board tile to highlight it`;

        return (
          <button
            aria-keyshortcuts={shortcut}
            aria-label={`${instruction}${isSelected ? "; click again to remove" : ""}`}
            aria-pressed={isSelected}
            className={`move-rating-tool move-rating-${rating}`}
            disabled={!drawingsVisible || moveIndex === null}
            draggable={drawingsVisible && moveIndex !== null}
            key={rating}
            onClick={() => {
              if (!drawingsVisible || moveIndex === null) return;
              setMoveRating(moveIndex, toggleMoveRating(currentRating, rating));
            }}
            onDragEnd={() => {
              document.documentElement.classList.remove(
                "is-dragging-move-rating",
              );
            }}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "copy";
              event.dataTransfer.setData(MOVE_RATING_DRAG_TYPE, rating);
              document.documentElement.classList.add("is-dragging-move-rating");
            }}
            title={
              !drawingsVisible
                ? `${instruction} — show drawings to rate a move`
                : moveIndex === null
                  ? `${instruction} — move forward to rate a move`
                  : `${instruction}${isSelected ? ". Click again to remove." : ""}`
            }
            type="button"
          >
            <HandDrawnRatingMark
              className="move-rating-tool-ring"
              rating={rating}
            />
            <span>{label}</span>
            <kbd aria-hidden="true">{shortcut}</kbd>
          </button>
        );
      })}
    </div>
  );
}

export default MoveRatingTools;
