import { memo, useContext } from "react";
import { SettingsContext } from "../../state/SettingsContext";
import { BOARD_ORIGIN, TILE_SIZE } from "./boardLayout";
import {
  isMoveRating,
  MOVE_RATING_DRAG_TYPE,
  toggleMoveRating,
  type MoveRating,
} from "../moveRatings";
import HandDrawnRatingMark from "../HandDrawnRatingMark";

function Tile({
  tileId,
  rotation,
  col,
  row,
  availableSpots,
  color,
  drawingsVisible,
  lastPlayedByColor,
  moveIndex,
  moveRating,
  setMoveRating,
  onPlaceMeeple,
}: {
  tileId: number;
  rotation: number;
  col: number;
  row: number;
  availableSpots?: { [key: number]: string };
  color: string;
  drawingsVisible: boolean;
  lastPlayedByColor?: string;
  moveIndex: number;
  moveRating?: MoveRating;
  setMoveRating: (moveIndex: number, rating: MoveRating | null) => void;
  onPlaceMeeple?: (spotId: number) => void;
}) {
  const { settings } = useContext(SettingsContext);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const spotId = parseInt(e.currentTarget.dataset.spotId || "0");
    onPlaceMeeple?.(spotId);
    e.preventDefault();
    return false;
  };

  const containerStyle = {
    top: `${BOARD_ORIGIN + row * TILE_SIZE}px`,
    left: `${BOARD_ORIGIN + col * TILE_SIZE}px`,
  };

  const art_style = settings.art_style;
  const tile_id = `tile${tileId}`;
  const tileStyle = {
    ...(lastPlayedByColor
      ? {
          "--last-played-border-color": `var(--${lastPlayedByColor}-tile-border-color, ${lastPlayedByColor})`,
        }
      : {}),
  } as React.CSSProperties;

  const handleRatingDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes(MOVE_RATING_DRAG_TYPE)) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleRatingDrop = (event: React.DragEvent<HTMLDivElement>) => {
    const rating = event.dataTransfer.getData(MOVE_RATING_DRAG_TYPE);
    if (!isMoveRating(rating)) return;

    event.preventDefault();
    event.stopPropagation();
    document.documentElement.classList.remove("is-dragging-move-rating");
    setMoveRating(moveIndex, toggleMoveRating(moveRating, rating));
  };

  return (
    <div
      className={`tile-container rotation_${rotation} can-rate-move${moveRating && drawingsVisible ? " has-move-rating" : ""}`}
      onDragOver={handleRatingDragOver}
      onDrop={handleRatingDrop}
      style={containerStyle}
    >
      <div
        className={`tile ${art_style} ${tile_id}${lastPlayedByColor ? " last-played" : ""}`}
        style={tileStyle}
      ></div>
      {moveRating && drawingsVisible && (
        <HandDrawnRatingMark
          accessibleLabel={`${moveRating} move`}
          className={`move-rating-ring move-rating-ring--${moveRating}`}
          rating={moveRating}
        />
      )}

      {availableSpots &&
        Object.keys(availableSpots)
          .map(Number)
          .map((spotId) => (
            <div
              className={`meeple meeple-spot meeple${spotId} ${availableSpots[spotId]} ${color}`}
              key={spotId}
              data-spot-id={spotId}
              onClick={handleClick}
            ></div>
          ))}
    </div>
  );
}

export default memo(Tile);
