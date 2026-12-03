import Board from "./board/Board";
import PlayersPanel from "./players_panel/PlayersPanel";
import "./GamePanel.css";
import Navigation from "./NavigationPanel";
import TotalScoreBar from "./TotalScoreBar";
import MoveRatingTools from "./MoveRatingTools";
import { useContext } from "react";
import { HelpContext } from "../state/HelpContext";
import DrawingToolbar from "./DrawingToolbar";

function GamePanel({
  boardRotation,
  onBoardTap,
}: {
  boardRotation: number;
  onBoardTap: () => boolean;
}) {
  const { reviewHelp, setReviewHelp } = useContext(HelpContext);

  const closeDrawingTools = () => {
    setReviewHelp((previous) => ({
      ...previous,
      drawing_tools: false,
    }));
  };

  return (
    <div className="game_panel">
      <PlayersPanel variant="mobile" />
      <Board boardRotation={boardRotation} onBoardTap={onBoardTap}></Board>
      <div
        aria-label="Review markup tools"
        className={`drawing-controls${reviewHelp.drawing_tools ? "" : " is-hidden"}`}
        role="group"
      >
        <button
          aria-label="Close drawing tools"
          className="drawing-controls-close"
          onClick={closeDrawingTools}
          title="Close drawing tools"
          type="button"
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            close
          </span>
        </button>
        <MoveRatingTools isVisible={reviewHelp.drawing_tools} />
        <DrawingToolbar isVisible={reviewHelp.drawing_tools} />
      </div>
      <Navigation></Navigation>
      <TotalScoreBar />
    </div>
  );
}

export default GamePanel;
