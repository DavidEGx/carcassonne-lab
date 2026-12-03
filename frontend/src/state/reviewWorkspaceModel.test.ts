import { describe, expect, test } from "vitest";
import TileFactory from "../model/Tile/TileFactory";
import type { GameDocument } from "../model/GameDocument";
import {
  defaultLineLabel,
  hasReviewMoves,
  MAX_RECENT_REVIEWS,
  manualTileRunAfterMutation,
  recentMoveNumber,
  recentAnalysisOverflow,
  reviewGameKey,
  reviewGameKeyFromPath,
  reviewGamePath,
  reviewSnapshot,
  reviewTitle,
  shouldPersistReviewMutation,
  shouldExtendReviewLine,
  type RecentReviewRecord,
  type ReviewLineRecord,
  type ReviewSnapshot,
} from "./reviewWorkspaceModel";

function document(overrides: Partial<GameDocument> = {}): GameDocument {
  return {
    version: 0,
    position: 1,
    discardPositions: [],
    stack: [36, 37, 38, 39].map((id) => TileFactory.get(id)),
    movements: [{ col: 1, row: 0, rotation: 0, meeplePosition: 0 }],
    players: [
      { name: "Ada", color: "red" },
      { name: "Grace", color: "blue" },
    ],
    ...overrides,
  };
}

describe("review workspace model", () => {
  test("excludes generated games with a tile stack but no placed tiles", () => {
    expect(
      hasReviewMoves(reviewSnapshot(document({ movements: [], position: 0 }))),
    ).toBe(false);
  });

  test("includes games after the first tile and when rewound to the start", () => {
    expect(hasReviewMoves(reviewSnapshot(document({ position: 1 })))).toBe(
      true,
    );
    expect(hasReviewMoves(reviewSnapshot(document({ position: 0 })))).toBe(
      true,
    );
  });

  test("keeps the 500 most recent analyses", () => {
    expect(MAX_RECENT_REVIEWS).toBe(500);
    const analyses = Array.from({ length: 502 }, (_, index) => ({
      id: index,
      updatedAt: index,
    }));

    expect(recentAnalysisOverflow(analyses).map(({ id }) => id)).toEqual([
      1, 0,
    ]);
  });
  test("identifies a game independently of its replay cursor", () => {
    expect(reviewGameKey(document({ position: 0 }))).toBe(
      reviewGameKey(document({ position: 3 })),
    );
  });

  test("resolves a clicked path independently of its saved cursor and query", () => {
    const game = document({ position: 3, discardPositions: [0] });
    expect(reviewGameKeyFromPath(reviewGamePath(game))).toBe(
      reviewGameKey(game),
    );
    expect(
      reviewGameKeyFromPath(reviewGamePath({ ...game, position: 0 })),
    ).toBe(reviewGameKey(game));
    expect(reviewGameKeyFromPath(reviewGamePath(document()))).not.toBe(
      reviewGameKey(game),
    );
  });

  test("retains player presentation in a navigable game path", () => {
    const path = reviewGamePath(document());
    expect(path).toContain("players=Ada%2CGrace");
    expect(path).toContain("colors=red%2Cblue");
  });

  test("uses player names and final scores for the workspace title", () => {
    expect(reviewTitle(document(), document().players, [35, 42])).toBe(
      "Ada 35 – 42 Grace",
    );
    expect(reviewTitle(document({ players: [] }))).toBe("Untitled review");
  });

  test("clamps a snapshot cursor to the available replay", () => {
    expect(reviewSnapshot(document({ position: 99 })).lastPosition).toBe(3);
  });

  test("labels original and variation lines", () => {
    const line = {
      parentId: null,
      forkMove: null,
    } as ReviewLineRecord;
    expect(defaultLineLabel(line)).toBe("Original");
    expect(defaultLineLabel({ ...line, parentId: "root", forkMove: 12 })).toBe(
      "Variation at #12",
    );
  });

  test("does not present the cursor after the final move", () => {
    const review = {
      lastPosition: 6,
      maxPosition: 6,
    } as RecentReviewRecord;
    expect(recentMoveNumber(review)).toBe(2);
  });

  test("extends at the line frontier but branches after a rewind", () => {
    const line = {
      gameKey: "game",
      maxPosition: 9,
    } as ReviewLineRecord;
    const snapshot = { gameKey: "game", lastPosition: 7 } as ReviewSnapshot;
    expect(shouldExtendReviewLine(line, snapshot)).toBe(true);
    expect(shouldExtendReviewLine(line, { ...snapshot, lastPosition: 6 })).toBe(
      false,
    );
  });

  test("can explicitly fork an alternative at the frontier", () => {
    const line = {
      gameKey: "game",
      maxPosition: 0,
      manualTileRun: false,
    } as ReviewLineRecord;
    const snapshot = { gameKey: "game", lastPosition: 0 } as ReviewSnapshot;
    expect(shouldExtendReviewLine(line, snapshot, "manual-tile")).toBe(false);
  });

  test("keeps consecutive manually selected tiles in one exploration line", () => {
    const snapshot = { gameKey: "game", lastPosition: 9 } as ReviewSnapshot;
    const line = {
      gameKey: "game",
      maxPosition: 9,
      manualTileRun: true,
    } as ReviewLineRecord;

    expect(shouldExtendReviewLine(line, snapshot, "manual-tile")).toBe(true);
    expect(manualTileRunAfterMutation(line, "edit")).toBe(true);
  });

  test("a normally drawn tile ends manual exploration", () => {
    const line = { manualTileRun: true } as ReviewLineRecord;

    expect(manualTileRunAfterMutation(line, "stack-tile")).toBe(false);
  });

  test("ordinary play keeps a game in recent analyses", () => {
    expect(
      shouldPersistReviewMutation({
        hasWorkspace: false,
        isFrontierContinuation: true,
        mutationKind: "stack-tile",
      }),
    ).toBe(false);
  });

  test("persists existing analyses, rewound edits, and manual tile choices", () => {
    expect(
      shouldPersistReviewMutation({
        hasWorkspace: true,
        isFrontierContinuation: true,
        mutationKind: "stack-tile",
      }),
    ).toBe(true);
    expect(
      shouldPersistReviewMutation({
        hasWorkspace: false,
        isFrontierContinuation: false,
        mutationKind: "edit",
      }),
    ).toBe(true);
    expect(
      shouldPersistReviewMutation({
        hasWorkspace: false,
        isFrontierContinuation: true,
        mutationKind: "manual-tile",
      }),
    ).toBe(true);
  });
});
