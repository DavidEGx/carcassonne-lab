import type Game from "./Game";
import type { GameDocument } from "./GameDocument";
import { replayGame } from "./GameReplay";
import { GAME_STATE, MOVEMENT_PARTS } from "./constants";

export type ReviewScoreHistory = {
  finished: boolean;
  realized: number[][];
  total: number[][];
};

/** Awarded and projected points after each move, independent of the cursor. */
export function reviewScoreHistory(document: GameDocument): ReviewScoreHistory {
  const scores: ReviewScoreHistory = {
    finished: false,
    realized: [document.players.map(() => 0)],
    total: [document.players.map(() => 0)],
  };
  const snapshot = (game: Game) => ({
    realized: game.players.map((player) => player.score),
    total: game.players.map((player) => player.totalScore),
  });
  const { game } = replayGame(
    { ...document, position: document.movements.length * MOVEMENT_PARTS },
    (game) => {
      const move = snapshot(game);
      scores.realized.push(move.realized);
      scores.total.push(move.total);
    },
  );
  // Discarding the remaining draws can settle endgame points after the last move.
  scores.finished = game.state === GAME_STATE.GAME_OVER;
  const final = snapshot(game);
  scores.realized[scores.realized.length - 1] = final.realized;
  scores.total[scores.total.length - 1] = final.total;
  return scores;
}
