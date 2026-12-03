import { useContext } from "react";
import { meepleStyleClassName } from "../meepleStyle";
import { useGameDocument } from "../state/GameContext";
import { HelpContext } from "../state/HelpContext";
import { SettingsContext } from "../state/SettingsContext";
import { getRealizedScoreShare, getScoreBalance } from "./scoreBalance";
import MeepleOutfit from "./MeepleOutfit";
import "./TotalScoreBar.css";

function TotalScoreBar() {
  const { game } = useGameDocument();
  const { reviewHelp } = useContext(HelpContext);
  const { settings } = useContext(SettingsContext);

  if (game.players.length !== 2) return null;

  const [firstPlayer, secondPlayer] = game.players;
  const showUnrealizedScore = reviewHelp.show_unrealized_score;
  const firstScore = showUnrealizedScore
    ? firstPlayer.totalScore
    : firstPlayer.score;
  const secondScore = showUnrealizedScore
    ? secondPlayer.totalScore
    : secondPlayer.score;
  const firstRealizedShare = getRealizedScoreShare(
    firstPlayer.score,
    firstScore,
  );
  const secondRealizedShare = getRealizedScoreShare(
    secondPlayer.score,
    secondScore,
  );
  const { difference, firstShare, markerPosition } = getScoreBalance(
    firstScore,
    secondScore,
  );
  const leader =
    difference === 0
      ? "The game is level"
      : `${difference > 0 ? firstPlayer.name : secondPlayer.name} leads by ${Math.abs(difference)}`;
  const differenceLabel =
    difference === 0 ? "Even" : `+${Math.abs(difference)}`;
  const firstScoreDescription = showUnrealizedScore
    ? `${firstScore} total points, ${firstPlayer.score} realized and ${firstPlayer.unrealizedScore} unrealized`
    : `${firstScore} realized points`;
  const secondScoreDescription = showUnrealizedScore
    ? `${secondScore} total points, ${secondPlayer.score} realized and ${secondPlayer.unrealizedScore} unrealized`
    : `${secondScore} realized points`;

  return (
    <aside
      aria-label={`${firstPlayer.name}: ${firstScoreDescription}. ${secondPlayer.name}: ${secondScoreDescription}. ${leader}.`}
      className={`total-score-balance ${meepleStyleClassName(settings.meeple_style)}`}
      role="img"
      title={`${firstPlayer.name}: ${firstScoreDescription} · ${secondPlayer.name}: ${secondScoreDescription} · ${leader}`}
    >
      <div
        aria-hidden="true"
        className={`score-balance-meeples score-balance-meeples-first ${firstPlayer.color}`}
      >
        {Array.from({ length: firstPlayer.meeples.length }, (_, index) => (
          <span className="score-balance-meeple" key={index}>
            <MeepleOutfit outfit={firstPlayer.outfit} />
          </span>
        ))}
      </div>
      <div
        aria-hidden="true"
        className={`score-balance-meeples score-balance-meeples-second ${secondPlayer.color}`}
      >
        {Array.from({ length: secondPlayer.meeples.length }, (_, index) => (
          <span className="score-balance-meeple" key={index}>
            <MeepleOutfit outfit={secondPlayer.outfit} />
          </span>
        ))}
      </div>
      <div className="score-balance-track">
        <div
          className={`score-balance-segment score-balance-first ${firstPlayer.color}`}
          style={{ height: `${firstShare}%` }}
        >
          <span
            className="score-balance-part score-balance-realized"
            style={{ height: `${firstRealizedShare}%` }}
          ></span>
          <span
            className="score-balance-part score-balance-unrealized"
            style={{ height: `${100 - firstRealizedShare}%` }}
          ></span>
        </div>
        <div
          className={`score-balance-segment score-balance-second ${secondPlayer.color}`}
          style={{ height: `${100 - firstShare}%` }}
        >
          <span
            className="score-balance-part score-balance-realized"
            style={{ height: `${secondRealizedShare}%` }}
          ></span>
          <span
            className="score-balance-part score-balance-unrealized"
            style={{ height: `${100 - secondRealizedShare}%` }}
          ></span>
        </div>
        <strong className="score-balance-value score-balance-value-first">
          {firstScore}
        </strong>
        <strong className="score-balance-value score-balance-value-second">
          {secondScore}
        </strong>
        <span
          className="score-balance-divider"
          style={{ top: `${firstShare}%` }}
        ></span>
      </div>
      <span
        className={`score-balance-difference ${difference > 0 ? firstPlayer.color : difference < 0 ? secondPlayer.color : "even"}`}
        style={{ top: `${markerPosition}%` }}
      >
        {differenceLabel}
      </span>
    </aside>
  );
}

export default TotalScoreBar;
