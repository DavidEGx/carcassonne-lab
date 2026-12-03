import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SettingsContext } from "../state/SettingsContext";
import { MOVEMENT_PARTS } from "../model/constants";
import ScoreGraph from "./ScoreGraph";

function renderGraph(
  move: number,
  showDifference = true,
  showBoard = false,
  showTotal = false,
  showBoardDifference = false,
  finished = false,
) {
  return renderToStaticMarkup(
    <SettingsContext.Provider
      value={{
        settings: {
          art_style: "abstractsonne",
          art_filter: "none",
          meeple_style: "classic",
          theme: "light",
          background: "",
          reviewSound: false,
          autoFitBoard: false,
          autoFitMargin: 24,
          tileTimelineView: "scores",
          scoreGraphShowBoard: showBoard,
          scoreGraphShowTotal: showTotal,
          scoreGraphShowDifference: showDifference,
          scoreGraphShowBoardDifference: showBoardDifference,
        },
        setSettings: () => {},
      }}
    >
      <ScoreGraph
        players={[
          { name: "Alice", color: "red" },
          { name: "Bob", color: "blue" },
        ]}
        scores={{
          finished,
          realized: [
            [0, 0],
            [0, 8],
            [9, 8],
          ],
          total: [
            [0, 0],
            [12, 8],
            [13, 19],
          ],
        }}
        position={move * MOVEMENT_PARTS}
        onNavigate={() => {}}
      />
    </SettingsContext.Provider>,
  );
}

describe("total score difference graph", () => {
  it("uses total points to identify either leader, even with other lines hidden", () => {
    expect(renderGraph(1)).toContain("Alice leads by 4 points");
    const markup = renderGraph(2);
    expect(markup).toContain("Bob leads by 6 points");
    expect(markup).not.toContain("+ Alice / − Bob");
    expect(markup.match(/<polyline/g)).toHaveLength(1);
  });

  it("shows ties on the zero line and plots positive values above negative values", () => {
    const markup = renderGraph(0);
    expect(markup).toContain("Move 0: Total diff: Tied");
    const points = markup
      .match(/<polyline[^>]*points="([^"]+)"/)![1]
      .split(" ")
      .map((point) => point.split(",").map(Number));
    expect(points[1][1]).toBeLessThan(points[0][1]);
    expect(points[2][1]).toBeGreaterThan(points[0][1]);
  });

  it("hides the main graph when both score types are disabled", () => {
    const markup = renderGraph(0);
    expect(markup).not.toContain('aria-label="Score graph.');
    expect(markup.match(/role="slider"/g)).toHaveLength(1);
    expect(markup).toContain("Board score");
    expect(markup).toContain("Total score");
    expect(renderGraph(0, false)).not.toContain("<svg");
  });

  it("shows the main graph when either score type is enabled", () => {
    for (const [board, total] of [
      [true, false],
      [false, true],
      [true, true],
    ]) {
      expect(
        renderGraph(0, true, board, total).match(/role="slider"/g),
      ).toHaveLength(2);
    }
  });

  it("can show board differences alone or alongside total differences", () => {
    const boardOnly = renderGraph(1, false, false, false, true);
    expect(boardOnly).toMatch(
      /Board diff · .*<strong[^>]*--blue-player-color[^>]*>\+8<\/strong>/,
    );
    expect(boardOnly.match(/<polyline/g)).toHaveLength(1);
    expect(boardOnly).not.toContain("score-graph-line is-dashed");
    const both = renderGraph(1, true, false, false, true);
    expect(both).toMatch(
      /Board diff · .*<strong[^>]*--blue-player-color[^>]*>\+8<\/strong>/,
    );
    expect(both).toMatch(
      /Total diff · .*<strong[^>]*--red-player-color[^>]*>\+4<\/strong>/,
    );
    expect(both.match(/<polyline/g)).toHaveLength(2);
    expect(both.match(/role="slider"/g)).toHaveLength(1);
    expect(both).toContain("score-graph-line is-dashed");
    expect(both).not.toContain("score-graph-swatch");
  });

  it("switches player colors exactly at zero and colors the current dot for the leader", () => {
    const markup = renderGraph(1, true, false, false, true);
    const gradients = [
      ...markup.matchAll(/<linearGradient[^>]*>(.*?)<\/linearGradient>/g),
    ];
    expect(gradients).toHaveLength(2);
    for (const [, stops] of gradients) {
      expect(stops.match(/offset="50%"/g)).toHaveLength(2);
      expect(stops.indexOf("--red-player-color")).toBeLessThan(
        stops.indexOf("--blue-player-color"),
      );
    }
    expect(markup).toMatch(
      /<circle[^>]*style="--score-line-color:var\(--blue-player-color, blue\)/,
    );
    expect(markup).toMatch(
      /<circle[^>]*style="--score-line-color:var\(--red-player-color, red\)/,
    );
    expect(renderGraph(0)).toMatch(
      /<circle[^>]*style="--score-line-color:var\(--score-difference-color\)/,
    );
  });

  it("fades only the final board segment and dot in finished games with both score types", () => {
    const markup = renderGraph(2, true, true, true, true, true);
    expect(markup.match(/<polyline[^>]*opacity="0.15"/g)).toHaveLength(3);
    expect(markup.match(/<circle[^>]*opacity="0.15"/g)).toHaveLength(3);
    expect(
      markup.match(/<polyline[^>]*is-dashed[^>]*opacity="0.15"/g),
    ).toBeNull();
    const earlier = renderGraph(1, true, true, true, true, true);
    expect(earlier.match(/<circle[^>]*opacity="0.15"/g)).toBeNull();
    expect(renderGraph(2, true, true, true, true, false)).not.toContain(
      'opacity="0.15"',
    );
    expect(renderGraph(2, false, true, false, true, true)).not.toContain(
      'opacity="0.15"',
    );
  });

  it("omits the extra graph when disabled", () => {
    expect(renderGraph(0, false)).not.toContain("Score diff graph.");
  });
});
