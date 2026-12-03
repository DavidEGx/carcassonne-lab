import "./PlayersPanel.css";
import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { meepleStyleClassName } from "../../meepleStyle";
import { useGameDocument } from "../../state/GameContext";
import Game from "../../model/Game";
import {
  formatPlayerColor,
  PLAYER_OUTFITS,
  type PlayerOutfit,
} from "../../model/playerColors";
import MeepleOutfit from "../MeepleOutfit";
import PlayerClass from "../../model/Player";
import { SettingsContext } from "../../state/SettingsContext";
import {
  PLAYER_COLORS,
  PLAYER_NAME_MAX_LENGTH,
  playerNameError,
} from "../../state/playerCustomization";

const SHOW_MEEPLE_OUTFIT_PICKER = false;

const PLAYER_COLOR_LABELS: Record<(typeof PLAYER_COLORS)[number], string> = {
  red: "Red",
  blue: "Blue",
  green: "Green",
  yellow: "Yellow",
  black: "Black",
};

function PlayersPanel({ variant }: { variant: "header" | "mobile" }) {
  const { game, updatePlayer } = useGameDocument();
  const { settings } = useContext(SettingsContext);
  const [showMobilePlayerNames, setShowMobilePlayerNames] = useState(false);
  const [editingPlayerIndex, setEditingPlayerIndex] = useState<number | null>(
    null,
  );
  const [draftName, setDraftName] = useState("");
  const [draftColor, setDraftColor] = useState("");
  const [draftOutfit, setDraftOutfit] = useState<PlayerOutfit>();
  const editorRootRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const nameInputId = useId();
  const crowdedClass = game.players.length >= 4 ? "players_panel--crowded" : "";

  useEffect(() => {
    if (editingPlayerIndex === null) return;

    if (variant === "mobile") {
      editorRootRef.current
        ?.querySelector<HTMLButtonElement>(".player-editor-close")
        ?.focus();
    } else {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    }

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !editorRootRef.current?.contains(event.target)
      ) {
        setEditingPlayerIndex(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEditingPlayerIndex(null);
      }
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [editingPlayerIndex, variant]);

  const openEditor = (index: number, player: PlayerClass) => {
    if (editingPlayerIndex === index) {
      setEditingPlayerIndex(null);
      return;
    }

    setDraftName(player.name);
    setDraftColor(player.color);
    setDraftOutfit(player.outfit);
    setEditingPlayerIndex(index);
  };

  const savePlayer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (editingPlayerIndex === null || playerNameError(draftName)) return;

    updatePlayer(editingPlayerIndex, {
      name: draftName,
      color: formatPlayerColor(draftColor, draftOutfit),
    });
    setEditingPlayerIndex(null);
  };

  const renderEditor = (player: PlayerClass, index: number) => (
    <form
      aria-label={`Edit ${player.name}`}
      className="player-editor"
      onSubmit={savePlayer}
      role="dialog"
    >
      <span className="player-editor-arrow" aria-hidden="true" />
      <div className="player-editor-heading">
        <span
          aria-hidden="true"
          className={`player-editor-avatar ${draftColor}`}
        >
          {draftName.trim().charAt(0).toLocaleUpperCase() || "?"}
        </span>
        <span>
          <span className="player-editor-eyebrow">Player {index + 1}</span>
          <strong>Edit player</strong>
        </span>
        <button
          aria-label="Close player editor"
          className="player-editor-close"
          onClick={() => setEditingPlayerIndex(null)}
          type="button"
        >
          <span aria-hidden="true" className="material-symbols-outlined">
            close
          </span>
        </button>
      </div>

      <label className="player-editor-label" htmlFor={nameInputId}>
        Player name
      </label>
      <div
        className={`player-name-field ${playerNameError(draftName) ? "has-error" : ""}`}
      >
        <input
          aria-describedby={`${nameInputId}-hint`}
          id={nameInputId}
          maxLength={PLAYER_NAME_MAX_LENGTH}
          onChange={(event) => setDraftName(event.target.value)}
          ref={nameInputRef}
          spellCheck="false"
          type="text"
          value={draftName}
        />
        <span className="player-name-count" aria-hidden="true">
          {draftName.length}/{PLAYER_NAME_MAX_LENGTH}
        </span>
      </div>
      <span
        className={`player-name-hint ${playerNameError(draftName) ? "has-error" : ""}`}
        id={`${nameInputId}-hint`}
      >
        {playerNameError(draftName) ??
          "This name appears throughout the review"}
      </span>

      <fieldset className="player-color-picker">
        <legend>Player color</legend>
        <div className="player-color-options">
          {PLAYER_COLORS.map((color) => {
            const owner = game.players.find(
              (otherPlayer, otherIndex) =>
                otherIndex !== index && otherPlayer.color === color,
            );

            return (
              <label
                className={`player-color-option ${color} ${owner ? "is-unavailable" : ""}`}
                key={color}
                title={
                  owner
                    ? `${PLAYER_COLOR_LABELS[color]} is used by ${owner.name}`
                    : PLAYER_COLOR_LABELS[color]
                }
              >
                <input
                  checked={draftColor === color}
                  disabled={Boolean(owner)}
                  name="player-color"
                  onChange={() => setDraftColor(color)}
                  type="radio"
                  value={color}
                />
                <span className="player-color-swatch">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined"
                  >
                    check
                  </span>
                </span>
                <span>{PLAYER_COLOR_LABELS[color]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {SHOW_MEEPLE_OUTFIT_PICKER && (
        <label className="player-outfit-picker">
          <span className="player-editor-label">Meeple outfit</span>
          <select
            value={draftOutfit ?? ""}
            onChange={(event) =>
              setDraftOutfit(
                PLAYER_OUTFITS.find(({ id }) => id === event.target.value)?.id,
              )
            }
          >
            <option value="">None</option>
            {PLAYER_OUTFITS.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}

      <button
        className="player-editor-save"
        disabled={
          Boolean(playerNameError(draftName)) ||
          (draftName.trim() === player.name &&
            draftColor === player.color &&
            draftOutfit === player.outfit)
        }
        type="submit"
      >
        Save changes
        <span aria-hidden="true" className="material-symbols-outlined">
          arrow_forward
        </span>
      </button>
    </form>
  );

  if (variant === "header") {
    return (
      <div
        aria-label={`Players: ${game.players.map((player) => player.name).join(" versus ")}`}
        className={`players_panel players_panel--header ${crowdedClass}`}
      >
        {game.players.map((player, index) => {
          const activeClass = game.activePlayer === player ? "active" : "";

          return (
            <div
              className="matchup-entry"
              key={`player-${index}`}
              ref={editingPlayerIndex === index ? editorRootRef : undefined}
            >
              {index > 0 && (
                <span className="matchup-vs" aria-hidden="true">
                  vs
                </span>
              )}
              <button
                aria-expanded={editingPlayerIndex === index}
                aria-haspopup="dialog"
                aria-current={activeClass ? "true" : undefined}
                className={`matchup-player ${player.color} ${activeClass} ${editingPlayerIndex === index ? "is-editing" : ""}`}
                onClick={() => openEditor(index, player)}
                title={`Edit ${player.name}`}
                type="button"
              >
                <span className="matchup-player-name">{player.name}</span>
                <span aria-hidden="true" className="matchup-edit-icon">
                  ✎
                </span>
              </button>
              {editingPlayerIndex === index && renderEditor(player, index)}
            </div>
          );
        })}
      </div>
    );
  }

  if (showMobilePlayerNames) {
    const player =
      editingPlayerIndex === null
        ? undefined
        : game.players[editingPlayerIndex];
    return (
      <>
        <div className="players_panel players_panel--mobile mobile-player-names">
          {game.players.map((candidate, index) => (
            <button
              key={index}
              aria-expanded={editingPlayerIndex === index}
              aria-haspopup="dialog"
              aria-label={`Edit ${candidate.name}`}
              className={`matchup-player ${candidate.color} ${game.activePlayer === candidate ? "active" : ""}`}
              onClick={() => openEditor(index, candidate)}
              type="button"
            >
              <span className="matchup-player-name">{candidate.name}</span>
              <span aria-hidden="true">✎</span>
            </button>
          ))}
          <button
            aria-label="Show scores and meeple counts"
            className="mobile-player-scores"
            onClick={() => {
              setEditingPlayerIndex(null);
              setShowMobilePlayerNames(false);
            }}
            type="button"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              social_leaderboard
            </span>
          </button>
        </div>
        {player && editingPlayerIndex !== null && (
          <div className="mobile-player-editor" ref={editorRootRef}>
            {renderEditor(player, editingPlayerIndex)}
          </div>
        )}
      </>
    );
  }

  return (
    <button
      aria-label="Player names"
      className={`players_panel players_panel--mobile ${crowdedClass} ${meepleStyleClassName(settings.meeple_style)}`}
      onClick={() => setShowMobilePlayerNames(true)}
      title="Show player names and edit players"
      type="button"
    >
      {game.players.map((p, i) => (
        <Player key={`player-${i}`} player={p} game={game}></Player>
      ))}
    </button>
  );
}

function Player({ game, player }: { game: Game; player: PlayerClass }) {
  const activeClass = game.activePlayer === player ? "active" : "";
  return (
    <span
      aria-current={activeClass ? "true" : undefined}
      aria-label={`${player.name}: ${player.meeples.length} meeples remaining, ${player.score} points${activeClass ? ", current turn" : ""}`}
      className={`player ${player.color} ${activeClass}`}
    >
      <span className="active-marker" aria-hidden="true"></span>
      <span className="player-heading">
        <span className="player-color" aria-hidden="true"></span>
        <span className="name">{player.name}</span>
        {activeClass && (
          <span className="turn-badge">
            <span className="turn-badge-desktop">Playing</span>
            <span className="turn-badge-mobile" aria-hidden="true">
              Turn
            </span>
          </span>
        )}
      </span>
      <span className="player-info">
        <span className="player-stat score" title={`${player.score} points`}>
          <span className="material-symbols-outlined" aria-hidden="true">
            social_leaderboard
          </span>
          <span className="stat-value">{player.score}</span>
          <span className="stat-label">Score</span>
        </span>
        <span
          className="player-stat meeple-counter"
          title={`${player.meeples.length} meeples remaining`}
        >
          <span className="meeple" aria-hidden="true">
            <MeepleOutfit outfit={player.outfit} />
          </span>
          <span className="stat-value">{player.meeples.length}</span>
          <span className="stat-label">Meeples</span>
        </span>
      </span>
    </span>
  );
}

export default PlayersPanel;
