import { useContext } from "react";
import { useGameDocument, useGameUi } from "../../state/GameContext";
import { HelpContext } from "../../state/HelpContext";
import { SettingsContext } from "../../state/SettingsContext";
import { PlaceHolder as PH } from "../../model/PlaceHolder";
import Tile from "../../model/Tile/Tile";
import { BOARD_ORIGIN, TILE_SIZE } from "./boardLayout";

const placeholderHoverIsAvailable = () =>
  window.matchMedia("(min-width: 769px) and (any-hover: hover)").matches;

function PlaceHolder({
  boardRotation,
  placeholder,
  col,
  row,
  availableTiles,
  confirmTilePlacement,
  moveSelectedTileToPlaceholder,
}: {
  boardRotation: number;
  placeholder: PH;
  col: number;
  row: number;
  availableTiles: Tile[];
  confirmTilePlacement: () => void;
  moveSelectedTileToPlaceholder: (col: number, row: number) => void;
}) {
  const { game } = useGameDocument();
  const { selectedTile, setHoveredPlaceholder } = useGameUi();
  const { reviewHelp } = useContext(HelpContext);
  const { settings } = useContext(SettingsContext);

  const params = {
    tile: selectedTile && selectedTile.tile,
    rotation: selectedTile?.rotation ?? 0,
    col: col,
    row: row,
  } as {
    tile: Tile;
    rotation: number;
    row: number;
    col: number;
  };

  const placeTile = () => {
    setHoveredPlaceholder(null);
    moveSelectedTileToPlaceholder(col, row);
  };

  const handleClick = (e: React.MouseEvent) => {
    placeTile();
    e.preventDefault();
    return false;
  };

  const handleRightClick = (e: React.MouseEvent) => {
    if (selectedTile?.col === col && selectedTile.row === row) {
      confirmTilePlacement();
    }
    e.stopPropagation();
    e.preventDefault();
    return false;
  };

  const handlePointerEnter = (event: React.PointerEvent, placeholder: PH) => {
    if (
      event.pointerType === "mouse" &&
      event.buttons === 0 &&
      placeholderHoverIsAvailable() &&
      reviewHelp.placeholder_hover
    ) {
      setHoveredPlaceholder(placeholder);
    }
  };
  const handlePointerLeave = () => {
    setHoveredPlaceholder(null);
  };

  const style: React.CSSProperties = {
    position: "absolute",
    top: `${BOARD_ORIGIN + row * TILE_SIZE}px`,
    left: `${BOARD_ORIGIN + col * TILE_SIZE}px`,
  };
  const labelStyle: React.CSSProperties = {
    transform: `rotate(${-boardRotation}deg)`,
  };
  const fittingTileCount =
    reviewHelp.placeholder_count || reviewHelp.highlight_dead_placeholders
      ? placeholder.tiles(availableTiles).length
      : 0;

  if (selectedTile && selectedTile.col === col && selectedTile.row === row) {
    const playerColor = game.activePlayer.color;
    const style = {
      transform: `rotate(${90 * (selectedTile?.rotation ?? 0)}deg)`,
      position: "absolute",
      top: `${BOARD_ORIGIN + row * TILE_SIZE}px`,
      left: `${BOARD_ORIGIN + col * TILE_SIZE}px`,
      "--placing-player-color": `var(--${playerColor}-player-color, ${playerColor})`,
    } as React.CSSProperties;

    const right_or_wrong = game.board.canPlaceTile(params) ? "right" : "wrong";

    return (
      <div
        className={`tile placing ${right_or_wrong} ${settings.art_style} tile${selectedTile.tile.id}`}
        style={style}
        onClick={handleClick}
        onContextMenu={handleRightClick}
      ></div>
    );
  }

  return (
    <div
      data-placeholder-name={placeholder.name}
      data-cell={`${col},${row}`}
      data-label-rotation={-boardRotation}
      className={`placeholder${reviewHelp.highlight_dead_placeholders && fittingTileCount === 0 ? " dead-space" : ""}`}
      style={style}
      onPointerEnter={(event) => handlePointerEnter(event, placeholder)}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
    >
      {reviewHelp.placeholder_count && (
        <span data-placeholder-count style={labelStyle}>
          {fittingTileCount}
        </span>
      )}
      {reviewHelp.placeholder_names && (
        <span data-placeholder-label style={labelStyle}>
          {placeholder.name}
        </span>
      )}
    </div>
  );
}
export default PlaceHolder;
