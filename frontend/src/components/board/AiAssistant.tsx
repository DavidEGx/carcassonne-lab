import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useGameDocument, useGameUi } from "../../state/GameContext";
import { canRunFullModel } from "../../offlineCache";
import { useGameActions } from "../../state/useGameActions";
import { SettingsContext } from "../../state/SettingsContext";
import { GAME_STATE } from "../../model/constants";
import { aiPosition, labMove } from "../../model/aiPosition";
import { BOARD_ORIGIN, TILE_SIZE } from "./boardLayout";
import Meeple from "./Meeple";
import { createPortal } from "react-dom";

type Result = {
  id: string;
  full?: boolean;
  move?: number[] | null;
  error?: boolean;
};
const roles: Record<string, string> = {
  C: "knight",
  F: "farmer",
  R: "thief",
  M: "priest",
};

export default function AiAssistant({
  board,
}: {
  board: React.RefObject<HTMLElement | null>;
}) {
  const { game } = useGameDocument();
  const { commitPlacement } = useGameActions();
  const { selectedTile } = useGameUi();
  const { settings } = useContext(SettingsContext);
  const liteWorker = useRef<Worker | null>(null);
  const fullWorker = useRef<Worker | null>(null);
  const gpuFailed = useRef(false);
  const sequence = useRef(0);
  const [result, setResult] = useState<Result>();
  const tile = selectedTile?.tile ?? game.stack.tiles[0];
  const supported = game.players.length === 2;
  const id =
    supported && tile && game.state === GAME_STATE.EXPECTING_TILE
      ? JSON.stringify(aiPosition(game, tile))
      : "";
  useEffect(
    () => () => {
      liteWorker.current?.terminate();
      fullWorker.current?.terminate();
      liteWorker.current = fullWorker.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!id) return;
    const requestId = ++sequence.current;
    let active = true;
    let finished = false;
    const run = (full: boolean) => {
      if (!active || finished) return;
      const ref = full ? fullWorker : liteWorker;
      const fail = () => {
        ref.current?.terminate();
        ref.current = null;
        if (full) gpuFailed.current = true;
        else if (active && !finished) setResult({ id, error: true });
      };
      try {
        const thread = (ref.current ??= new Worker("/ai/worker.mjs", {
          type: "module",
          name: full ? "Sharakussonne" : "Sharakussonne Lite",
        }));
        thread.onmessage = ({ data }) => {
          if (!active || finished || data.id !== requestId) return;
          if (data.error) {
            fail();
            return;
          }
          if (full || !data.move) {
            finished = true;
            (full ? liteWorker : fullWorker).current?.postMessage({
              cancel: true,
            });
          }
          setResult({ id, move: data.move, full });
        };
        thread.onerror = fail;
        thread.postMessage({ id: requestId, position: JSON.parse(id), full });
      } catch {
        fail();
      }
    };
    const timer = setTimeout(() => {
      run(false);
      if (!gpuFailed.current)
        void canRunFullModel().then((available) => {
          if (available) run(true);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
      liteWorker.current?.postMessage({ cancel: true });
      fullWorker.current?.postMessage({ cancel: true });
    };
  }, [id]);
  const current = result?.id === id ? result : undefined;
  const hint = current?.move ? labMove(tile, current.move) : null;
  const valid =
    hint && hint.position >= 0 && game.board.canPlaceTile({ ...hint, tile });
  const showHint =
    hint &&
    valid &&
    !(selectedTile?.col === hint.col && selectedTile.row === hint.row);
  const cell = showHint ? `${hint.col},${hint.row}` : null;
  // The preview passes clicks through to the underlying placeholder.
  // Mark that same hit target so hover works even with placeholder tips off.
  useLayoutEffect(() => {
    if (!cell) return;
    const target = board.current?.querySelector(
      `.placeholder[data-cell="${cell}"]`,
    );
    target?.classList.add("ai-target");
    return () => target?.classList.remove("ai-target");
  }, [board, cell, game]);
  let label = "";
  if (!supported) label = "AI requires two players";
  else if (id && current) {
    if (current.error || (hint && !valid)) label = "AI unavailable";
    else if (!hint) label = "Discard this tile";
  }
  const player = game.activePlayer;
  return (
    <>
      {label &&
        board.current &&
        createPortal(
          <span className="ai-status" role="status">
            {label}
          </span>,
          board.current,
        )}
      {hint && showHint && (
        <div
          className={`tile-container ai-suggestion rotation_${hint.rotation}`}
          style={{
            left: BOARD_ORIGIN + hint.col * TILE_SIZE,
            top: BOARD_ORIGIN + hint.row * TILE_SIZE,
          }}
        >
          <span
            className="ai-caption"
            style={{
              transform: `rotate(calc(var(--board-counter-rotation, 0deg) - ${90 * hint.rotation}deg))`,
            }}
          >
            <button
              key={current?.move?.join(",")}
              type="button"
              className="ai-confirm panzoom-exclude"
              aria-label={`Confirm AI suggestion, ${hint.position ? roles[hint.kind ?? ""] : "no meeple"}`}
              title={
                current?.full
                  ? "Play Sharakussonne’s suggestion"
                  : "Play Sharakussonne Lite’s suggestion"
              }
              onClick={(event) => {
                event.stopPropagation();
                commitPlacement(
                  {
                    tile,
                    col: hint.col,
                    row: hint.row,
                    rotation: hint.rotation,
                  },
                  hint.position,
                );
              }}
            >
              AI suggestion <span aria-hidden="true">✓</span>
            </button>
          </span>
          <span className={`tile ${settings.art_style} tile${tile.id}`} />
          <Meeple
            position={hint.position}
            type={roles[hint.kind ?? ""]}
            color={player.color}
            outfit={player.outfit}
            scored={false}
          />
        </div>
      )}
    </>
  );
}
