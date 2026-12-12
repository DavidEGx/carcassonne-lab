import { useContext, type CSSProperties } from "react";
import { useGameDocument, useGameUi } from "../../state/GameContext";
import { HelpContext } from "../../state/HelpContext";
import { SettingsContext } from "../../state/SettingsContext";
import Tile from "../../model/Tile/Tile";
import TileFactory from "../../model/Tile/TileFactory";
import { useGameActions } from "../../state/useGameActions";
import { GAME_STATE } from "../../model/constants";
import { remainingReviewTiles } from "../../model/remainingReviewTiles";

const allTiles = TileFactory.getAll();
const reviewTilesInDefaultOrder = allTiles.filter((outer) => {
  return !allTiles.find(
    (inner) => inner.id > outer.id && inner.type === outer.type,
  );
});
const reviewTileOrder = [
  16, 17, 18, 19, 15, 12, 13, 14, 11, 9, 10, 22, 3, 4, 5, 6, 23, 24, 1, 2, 7, 8,
  20, 21,
];
const reviewTiles = reviewTileOrder.map(
  (position) => reviewTilesInDefaultOrder[position - 1],
);

function TilesPanel() {
  const { game } = useGameDocument();
  const { reviewHelp, setReviewHelp } = useContext(HelpContext);
  const availableTiles = remainingReviewTiles(game);
  const tilesLeft = availableTiles.length;
  const tilesDiscarded = game.discardedTiles.length;
  const playerColor = game.activePlayer.color;
  const panelStyle = {
    "--selected-tile-border-color": `var(--${playerColor}-player-color, ${playerColor})`,
  } as CSSProperties;

  const handleClickRemainingTiles = () => {
    setReviewHelp((prevState) => ({
      ...prevState,
      tile_count: !prevState.tile_count,
    }));
  };

  const handleClickPlaceholderHover = () => {
    setReviewHelp((prevState) => ({
      ...prevState,
      placeholder_hover: !prevState.placeholder_hover,
    }));
  };

  const handleClickPlaceholderCount = () => {
    setReviewHelp((prevState) => ({
      ...prevState,
      placeholder_count: !prevState.placeholder_count,
      placeholder_names: prevState.placeholder_count
        ? prevState.placeholder_names
        : false,
    }));
  };

  const handleClickHighlightDeadPlaceholders = () => {
    setReviewHelp((prevState) => ({
      ...prevState,
      highlight_dead_placeholders: !prevState.highlight_dead_placeholders,
    }));
  };

  const handleClickPlaceholderLabels = () => {
    setReviewHelp((prevState) => ({
      ...prevState,
      placeholder_names: !prevState.placeholder_names,
      placeholder_count: prevState.placeholder_names
        ? prevState.placeholder_count
        : false,
    }));
  };

  const handleClickShowUnrealizedScore = () => {
    setReviewHelp((prevState) => ({
      ...prevState,
      show_unrealized_score: !prevState.show_unrealized_score,
    }));
  };

  const handleClickLastPlayedBorders = () => {
    setReviewHelp((prevState) => ({
      ...prevState,
      last_played_borders: !prevState.last_played_borders,
    }));
  };

  const handleClickDrawingTools = () => {
    setReviewHelp((prevState) => ({
      ...prevState,
      drawing_tools: !prevState.drawing_tools,
    }));
  };

  return (
    <div className="tiles-panel" style={panelStyle}>
      <header className="panel-heading">
        <span>Tile library</span>
        <h1>Review</h1>
      </header>
      <div className="tile-summary" aria-label="Tile counts">
        <span
          className="tile-summary-item"
          title={`There are ${tilesLeft} tiles remaining in the game`}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            stacks
          </span>
          <span className="tile-summary-copy">
            <strong>{tilesLeft}</strong>
            <small>Remaining</small>
          </span>
        </span>
        <span
          className={`tile-summary-item discarded-summary ${tilesDiscarded > 0 ? "has-discards" : ""}`}
          title={`${tilesDiscarded} tile${tilesDiscarded === 1 ? " has" : "s have"} been discarded`}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            delete
          </span>
          <span className="tile-summary-copy">
            <strong>{tilesDiscarded}</strong>
            <small>Discarded</small>
          </span>
        </span>
      </div>
      <div className="tile-library">
        <ol>
          {reviewTiles.map((t) => (
            <TileElement key={t.id} tile={t} availableTiles={availableTiles} />
          ))}
        </ol>
      </div>
      <form className="review-options">
        <h2>Board overlays</h2>
        <div title="Suggest a tile placement and meeple for two-player review using Sharakussonne Lite on this device.">
          <input
            id="aiAssistant"
            type="checkbox"
            checked={reviewHelp.ai_assistant}
            onChange={() =>
              setReviewHelp((prev) => ({
                ...prev,
                ai_assistant: !prev.ai_assistant,
              }))
            }
          />
          <label htmlFor="aiAssistant">AI Assistant</label>
        </div>
        <div
          className="desktop-drawing-option"
          title="Show or hide drawing tools. Keyboard shortcuts 1–4 remain available when hidden."
        >
          <input
            id="displayDrawingTools"
            type="checkbox"
            onChange={handleClickDrawingTools}
            checked={reviewHelp.drawing_tools}
          ></input>
          <label htmlFor="displayDrawingTools">Drawing Tools</label>
        </div>
        <div title="Color placeholders red when no remaining tile can fit there.">
          <input
            id="highlightDeadPlaceholders"
            type="checkbox"
            onChange={handleClickHighlightDeadPlaceholders}
            checked={reviewHelp.highlight_dead_placeholders}
          ></input>
          <label htmlFor="highlightDeadPlaceholders">
            Highlight Dead Placeholders
          </label>
        </div>
        <div title="Show a player-colored border around each player's most recently placed tile.">
          <input
            id="displayLastPlayedBorders"
            type="checkbox"
            onChange={handleClickLastPlayedBorders}
            checked={reviewHelp.last_played_borders}
          ></input>
          <label htmlFor="displayLastPlayedBorders">Last Played Borders</label>
        </div>
        <div title="Show how many remaining tiles can fit in each board placeholder.">
          <input
            id="displayPlacelderInfo"
            onChange={handleClickPlaceholderCount}
            checked={reviewHelp.placeholder_count}
            type="checkbox"
          ></input>
          <label htmlFor="displayPlacelderInfo">Placeholder Count</label>
        </div>
        <div title="Highlight tile types that cannot be placed when hovering a board placeholder.">
          <input
            id="displayPlacelderHover"
            onChange={handleClickPlaceholderHover}
            checked={reviewHelp.placeholder_hover}
            type="checkbox"
          ></input>
          <label htmlFor="displayPlacelderHover">Placeholder Hover</label>
        </div>
        <div title="Show placeholder labels on the board instead of fit counts.">
          <input
            id="displayPlacelderLabels"
            type="checkbox"
            onChange={handleClickPlaceholderLabels}
            checked={reviewHelp.placeholder_names}
          ></input>
          <label htmlFor="displayPlacelderLabels">Placeholder Labels</label>
        </div>
        <div title="Show how many matching tiles remain on each tile type.">
          <input
            id="displayRemainingTiles"
            type="checkbox"
            onChange={handleClickRemainingTiles}
            checked={reviewHelp.tile_count}
          ></input>
          <label htmlFor="displayRemainingTiles">Remaining Tiles</label>
        </div>
        <div title="Include estimated points from unfinished features in the score balance bar.">
          <input
            id="displayUnrealizedScore"
            type="checkbox"
            onChange={handleClickShowUnrealizedScore}
            checked={reviewHelp.show_unrealized_score}
          ></input>
          <label htmlFor="displayUnrealizedScore">Show Unrealized Score</label>
        </div>
      </form>
    </div>
  );
}

function TileElement({
  tile,
  availableTiles,
}: {
  tile: Tile;
  availableTiles: Tile[];
}) {
  const { game } = useGameDocument();
  const { selectedTile, hoveredPlaceholder } = useGameUi();
  const { reviewHelp } = useContext(HelpContext);
  const { settings } = useContext(SettingsContext);
  const { selectTile } = useGameActions();
  const remainingCount = availableTiles.filter(
    (availableTile) => availableTile.type === tile.type,
  ).length;

  const selected =
    selectedTile && selectedTile.tile.type === tile.type ? "selected" : "";
  const selectable =
    (game.state === GAME_STATE.EXPECTING_TILE ||
      game.state === GAME_STATE.GAME_OVER) &&
    remainingCount
      ? "selectable"
      : "";
  const notfit =
    (hoveredPlaceholder && hoveredPlaceholder.tiles([tile]).length === 0) ||
    (reviewHelp.tile_count && remainingCount === 0)
      ? "notfit"
      : "";

  const handleTileSelection = (typeId: number) => {
    if (selectedTile && selectedTile.tile.type === typeId) {
      selectTile(game.stack.tiles[0] ?? null);
    } else {
      selectTile(
        game.stack.find({ typeId })[0] ??
          availableTiles.find(
            (availableTile) => availableTile.type === typeId,
          ) ??
          null,
      );
    }
  };

  const remaining = reviewHelp.tile_count ? remainingCount : undefined;
  const discardedCount = game.discardedTiles.filter(
    (discardedTile) => discardedTile.type === tile.type,
  ).length;

  return (
    <li
      className={`tile ${selected} ${selectable} ${notfit}`}
      onClick={() => {
        if (selectable) {
          handleTileSelection(tile.type);
        }
      }}
    >
      <span
        aria-hidden="true"
        className={`tile tile-library-art ${settings.art_style} tile${tile.id}`}
      />
      <span className="remaining-count">{remaining}</span>
      {discardedCount > 0 && (
        <span
          aria-label={`${discardedCount} discarded`}
          className="discarded-tile-marker"
          title={`${discardedCount} discarded`}
        >
          <span className="material-symbols-outlined">delete</span>
          {discardedCount > 1 && <small>{discardedCount}</small>}
        </span>
      )}
    </li>
  );
}

export default TilesPanel;
