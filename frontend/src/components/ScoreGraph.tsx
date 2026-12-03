import {
  useContext,
  useId,
  useRef,
  type CSSProperties,
  type PointerEvent,
  type SVGProps,
} from "react";
import type { PlayerDocument } from "../model/GameDocument";
import { MOVEMENT_PARTS } from "../model/constants";
import { SettingsContext } from "../state/SettingsContext";
import type { ReviewScoreHistory } from "../model/reviewScoreHistory";
import "./ScoreGraph.css";

const WIDTH = 640;
const HEIGHT = 180;
const LEFT = 42;
const RIGHT = WIDTH - 12;
const TOP = 16;
const BOTTOM = HEIGHT - 30;

function ScorePolyline({
  points,
  dashed,
  fadeEnd,
  style,
}: {
  points: string[];
  dashed: boolean;
  fadeEnd: boolean;
  style?: CSSProperties;
}) {
  const className = `score-graph-line${dashed ? " is-dashed" : ""}`;
  return (
    <>
      <polyline
        className={className}
        style={style}
        points={(fadeEnd ? points.slice(0, -1) : points).join(" ")}
      />
      {fadeEnd && (
        <polyline
          className={className}
          style={style}
          points={points.slice(-2).join(" ")}
          opacity={0.15}
        />
      )}
    </>
  );
}

export default function ScoreGraph({
  players,
  scores: history,
  position,
  onNavigate,
}: {
  players: PlayerDocument[];
  scores: ReviewScoreHistory;
  position: number;
  onNavigate: (position: number) => void;
}) {
  const { settings, setSettings } = useContext(SettingsContext);
  const differenceGradientId = useId();
  const playerColor = (index: number) =>
    `var(--${players[index].color}-player-color, ${players[index].color})`;
  const scrubRef = useRef<{ pointerId: number; lastMove: number } | null>(null);
  const showBoard = settings.scoreGraphShowBoard;
  const showTotal = settings.scoreGraphShowTotal;
  const fadeBoardEnd =
    history.finished &&
    history.realized.length - 1 > 0 &&
    showBoard &&
    showTotal;
  const fadeBoardDiffEnd =
    history.finished &&
    history.realized.length - 1 > 0 &&
    settings.scoreGraphShowBoardDifference &&
    settings.scoreGraphShowDifference;
  const series = [
    ...(showBoard
      ? [{ label: "Board score", scores: history.realized, dashed: false }]
      : []),
    ...(showTotal
      ? [{ label: "Total score", scores: history.total, dashed: true }]
      : []),
  ];
  const lastMove = history.realized.length - 1;
  const currentMove = Math.min(lastMove, Math.floor(position / MOVEMENT_PARTS));
  const maxScore = Math.max(
    10,
    ...series.flatMap(({ scores }) => scores.flat()),
  );
  const tickStep = Math.max(5, Math.ceil(maxScore / 4 / 5) * 5);
  const ceiling = Math.ceil(maxScore / tickStep) * tickStep;
  const x = (move: number) =>
    LEFT + (move / Math.max(1, lastMove)) * (RIGHT - LEFT);
  const y = (score: number) => BOTTOM - (score / ceiling) * (BOTTOM - TOP);
  const navigate = (move: number) => {
    const clampedMove = Math.max(0, Math.min(lastMove, move));
    const previousMove =
      scrubRef.current?.lastMove ?? position / MOVEMENT_PARTS;
    if (clampedMove === previousMove) return;
    if (scrubRef.current) scrubRef.current.lastMove = clampedMove;
    onNavigate(clampedMove * MOVEMENT_PARTS);
  };
  const navigateAtPointer = (element: SVGSVGElement, clientX: number) => {
    const bounds = element.getBoundingClientRect();
    if (bounds.width <= 0) return;
    const chartX = ((clientX - bounds.left) / bounds.width) * WIDTH;
    navigate(Math.round(((chartX - LEFT) / (RIGHT - LEFT)) * lastMove));
  };
  const endScrub = (event: PointerEvent<SVGSVGElement>) => {
    if (scrubRef.current?.pointerId !== event.pointerId) return;
    scrubRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const navigationProps: SVGProps<SVGSVGElement> = {
    onPointerDown: (event) => {
      if (!event.isPrimary || event.button !== 0 || scrubRef.current) return;
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      scrubRef.current = {
        pointerId: event.pointerId,
        lastMove: position / MOVEMENT_PARTS,
      };
      navigateAtPointer(event.currentTarget, event.clientX);
    },
    onPointerMove: (event) => {
      if (scrubRef.current?.pointerId !== event.pointerId) return;
      navigateAtPointer(event.currentTarget, event.clientX);
    },
    onPointerUp: (event) => {
      if (scrubRef.current?.pointerId !== event.pointerId) return;
      navigateAtPointer(event.currentTarget, event.clientX);
      endScrub(event);
    },
    onPointerCancel: endScrub,
    onLostPointerCapture: endScrub,
    onClick: (event) => {
      // Pointer clicks already navigate on press; retain assistive clicks.
      if (event.detail === 0)
        navigateAtPointer(event.currentTarget, event.clientX);
    },
    onKeyDown: (event) => {
      const move =
        event.key === "ArrowLeft" || event.key === "ArrowDown"
          ? currentMove - 1
          : event.key === "ArrowRight" || event.key === "ArrowUp"
            ? currentMove + 1
            : event.key === "Home"
              ? 0
              : event.key === "End"
                ? lastMove
                : null;
      if (move === null) return;
      event.preventDefault();
      event.stopPropagation();
      navigate(move);
    },
  };
  const differenceSeries =
    players.length === 2
      ? [
          ...(settings.scoreGraphShowBoardDifference
            ? [
                {
                  label: "Board diff",
                  scores: history.realized,
                  dashed: false,
                },
              ]
            : []),
          ...(settings.scoreGraphShowDifference
            ? [
                {
                  label: "Total diff",
                  scores: history.total,
                  dashed: true,
                },
              ]
            : []),
        ].map(({ scores, ...series }) => ({
          ...series,
          differences: scores.map((scores) => scores[0] - scores[1]),
        }))
      : [];
  const differenceLimit = Math.max(
    5,
    Math.ceil(
      Math.max(
        0,
        ...differenceSeries.flatMap(({ differences }) =>
          differences.map(Math.abs),
        ),
      ) / 5,
    ) * 5,
  );
  const differenceY = (difference: number) =>
    52 - (difference / differenceLimit) * 36;
  const describeDifference = (difference: number) =>
    difference === 0
      ? "Tied"
      : `${players[difference > 0 ? 0 : 1].name} leads by ${Math.abs(difference)} points`;
  const differenceDescription = differenceSeries
    .map(
      ({ label, differences }) =>
        `${label}: ${describeDifference(differences[currentMove])}`,
    )
    .join("; ");

  return (
    <div className="score-graph" id="review-score-graph">
      <div className="score-graph-heading">
        <div className="score-graph-legend" aria-live="polite">
          {players.map((player, index) => (
            <span
              className="score-graph-player"
              key={index}
              style={
                {
                  "--score-line-color": `var(--${player.color}-player-color, ${player.color})`,
                } as CSSProperties
              }
            >
              <i aria-hidden="true" />
              <span>{player.name}</span>
              <strong
                title="Board score"
                aria-label={`Board score: ${history.realized[currentMove][index]}`}
              >
                {history.realized[currentMove][index]}
              </strong>
              <span aria-hidden="true">/</span>
              <strong
                title="Total score"
                aria-label={`Total score: ${history.total[currentMove][index]}`}
              >
                {history.total[currentMove][index]}
              </strong>
            </span>
          ))}
        </div>
      </div>
      {(showBoard || showTotal) && (
        <svg
          aria-label="Score graph. Drag, click, or use left and right arrows to review a move."
          aria-valuemin={0}
          aria-valuemax={lastMove}
          aria-valuenow={currentMove}
          aria-valuetext={`Move ${currentMove}${series.map(({ label, scores }) => `; ${label}: ${players.map((player, index) => `${player.name} ${scores[currentMove][index]} points`).join(", ")}`).join("")}`}
          role="slider"
          tabIndex={0}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          {...navigationProps}
        >
          <text x={LEFT} y={10}>
            Points
          </text>
          {Array.from(
            { length: ceiling / tickStep + 1 },
            (_, index) => index * tickStep,
          ).map((score) => (
            <g key={score}>
              <line
                className="score-graph-grid"
                x1={LEFT}
                x2={RIGHT}
                y1={y(score)}
                y2={y(score)}
              />
              <text textAnchor="end" x={LEFT - 7} y={y(score) + 4}>
                {score}
              </text>
            </g>
          ))}
          {[
            ...new Set([
              0,
              ...Array.from(
                { length: Math.floor(lastMove / 10) },
                (_, index) => (index + 1) * 10,
              ).filter((move) => lastMove - move >= 5),
              lastMove,
            ]),
          ].map((move) => (
            <text key={move} textAnchor="middle" x={x(move)} y={BOTTOM + 16}>
              {move}
            </text>
          ))}
          <text textAnchor="middle" x={(LEFT + RIGHT) / 2} y={HEIGHT - 1}>
            Move
          </text>
          <line
            className="score-graph-cursor"
            x1={x(currentMove)}
            x2={x(currentMove)}
            y1={TOP}
            y2={BOTTOM}
          />
          {series.map(({ label, scores, dashed }) =>
            players.map((player, index) => (
              <g
                key={`${label}-${index}`}
                style={
                  {
                    "--score-line-color": `var(--${player.color}-player-color, ${player.color})`,
                  } as CSSProperties
                }
              >
                <ScorePolyline
                  dashed={dashed}
                  fadeEnd={!dashed && fadeBoardEnd}
                  points={scores.map(
                    (score, move) => `${x(move)},${y(score[index])}`,
                  )}
                />
                <circle
                  className={`score-graph-dot${dashed ? " is-dashed" : ""}`}
                  cx={x(currentMove)}
                  cy={y(scores[currentMove][index])}
                  r={3.5}
                  opacity={
                    !dashed && fadeBoardEnd && currentMove === lastMove
                      ? 0.15
                      : 1
                  }
                />
              </g>
            )),
          )}
        </svg>
      )}
      {differenceSeries.length > 0 && (
        <div className="score-graph-difference">
          <div className="score-graph-difference-heading" aria-live="polite">
            {differenceSeries.map(({ label, differences }) => (
              <span key={label}>
                {label} ·{" "}
                <strong
                  aria-label={describeDifference(differences[currentMove])}
                  style={{
                    color:
                      differences[currentMove] === 0
                        ? "var(--muted-text)"
                        : playerColor(differences[currentMove] > 0 ? 0 : 1),
                  }}
                >
                  {differences[currentMove] === 0
                    ? "0"
                    : `+${Math.abs(differences[currentMove])}`}
                </strong>
              </span>
            ))}
          </div>
          <svg
            className="score-graph-difference-chart"
            aria-label="Score diff graph. Drag, click, or use left and right arrows to review a move."
            aria-valuemin={0}
            aria-valuemax={lastMove}
            aria-valuenow={currentMove}
            aria-valuetext={`Move ${currentMove}: ${differenceDescription}`}
            role="slider"
            tabIndex={0}
            viewBox={`0 0 ${WIDTH} 112`}
            preserveAspectRatio="none"
            {...navigationProps}
          >
            <defs>
              {differenceSeries.map(({ label, dashed }) => (
                <linearGradient
                  key={label}
                  id={`${differenceGradientId}-${dashed ? "total" : "board"}`}
                  gradientUnits="userSpaceOnUse"
                  x1={0}
                  x2={0}
                  y1={differenceY(differenceLimit)}
                  y2={differenceY(-differenceLimit)}
                >
                  {/* A hard transition at zero colors even segments crossing between moves. */}
                  {[0, 1].map((playerIndex) => (
                    <stop
                      key={playerIndex}
                      offset="50%"
                      stopColor={
                        dashed
                          ? `color-mix(in srgb, ${playerColor(playerIndex)} 85%, white)`
                          : playerColor(playerIndex)
                      }
                    />
                  ))}
                </linearGradient>
              ))}
            </defs>
            {[-differenceLimit, 0, differenceLimit].map((difference) => (
              <g key={difference}>
                <line
                  className={
                    difference === 0 ? "score-graph-zero" : "score-graph-grid"
                  }
                  x1={LEFT}
                  x2={RIGHT}
                  y1={differenceY(difference)}
                  y2={differenceY(difference)}
                />
                <text
                  textAnchor="end"
                  x={LEFT - 7}
                  y={differenceY(difference) + 4}
                >
                  {difference > 0 ? `+${difference}` : difference}
                </text>
              </g>
            ))}
            <line
              className="score-graph-cursor"
              x1={x(currentMove)}
              x2={x(currentMove)}
              y1={16}
              y2={88}
            />
            {differenceSeries.map(({ label, differences, dashed }) => (
              <g key={label}>
                <ScorePolyline
                  dashed={dashed}
                  fadeEnd={!dashed && fadeBoardDiffEnd}
                  style={{
                    stroke: `url(#${differenceGradientId}-${dashed ? "total" : "board"})`,
                  }}
                  points={differences.map(
                    (difference, move) =>
                      `${x(move)},${differenceY(difference)}`,
                  )}
                />
                <circle
                  className={`score-graph-dot${dashed ? " is-dashed" : ""}`}
                  style={
                    {
                      "--score-line-color":
                        differences[currentMove] === 0
                          ? "var(--score-difference-color)"
                          : playerColor(differences[currentMove] > 0 ? 0 : 1),
                    } as CSSProperties
                  }
                  cx={x(currentMove)}
                  cy={differenceY(differences[currentMove])}
                  r={3.5}
                  opacity={
                    !dashed && fadeBoardDiffEnd && currentMove === lastMove
                      ? 0.15
                      : 1
                  }
                />
              </g>
            ))}
            <text x={LEFT} y={106} textAnchor="middle">
              0
            </text>
            <text x={RIGHT} y={106} textAnchor="middle">
              {lastMove}
            </text>
            <text x={(LEFT + RIGHT) / 2} y={106} textAnchor="middle">
              Move
            </text>
          </svg>
        </div>
      )}
      <div className="score-graph-toggles">
        {(
          [
            [
              "scoreGraphShowBoard",
              "Board score",
              "Show points already scored for both players",
            ],
            [
              "scoreGraphShowTotal",
              "Total score",
              "Show scored points plus unfinished points for both players",
            ],
            [
              "scoreGraphShowBoardDifference",
              "Board diff",
              "Show the diff between both players’ already scored points",
            ],
            [
              "scoreGraphShowDifference",
              "Total diff",
              "Show the diff between both players’ total scores",
            ],
          ] as const
        ).map(([key, label, title]) => (
          <label className="score-graph-score-toggle" key={key} title={title}>
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                setSettings((current) => ({ ...current, [key]: checked }));
              }}
              onKeyDown={(event) => {
                if (event.key === " ") event.stopPropagation();
              }}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {lastMove === 0 && (
        <span className="score-graph-empty">
          Play a move to start the score graph.
        </span>
      )}
    </div>
  );
}
