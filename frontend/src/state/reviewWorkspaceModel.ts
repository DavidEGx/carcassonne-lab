import { formatGamePath, parseGamePath } from "../model/GameCodec";
import type { GameDocument, PlayerDocument } from "../model/GameDocument";
import { replayGame } from "../model/GameReplay";
import { MOVEMENT_PARTS } from "../model/constants";

export const MAX_RECENT_REVIEWS = 500;

export type ReviewSnapshot = {
  gameKey: string;
  gamePath: string;
  lastPosition: number;
  maxPosition: number;
  title: string;
};

export type ReviewWorkspaceRecord = {
  id: string;
  rootLineId: string;
  title: string;
  lineCount: number;
  label?: string | null;
  lastGamePath: string;
  lastLineId: string;
  starred: boolean;
  createdAt: number;
  updatedAt: number;
};

export type ReviewLineRecord = {
  id: string;
  workspaceId: string;
  parentId: string | null;
  forkMove: number | null;
  label: string | null;
  gameKey: string;
  gamePath: string;
  lastPosition: number;
  maxPosition: number;
  manualTileRun: boolean;
  revision: number;
  createdAt: number;
  updatedAt: number;
};

export type ReviewMutationKind = "edit" | "manual-tile" | "stack-tile";

export type ReviewPathAliasRecord = {
  gameKey: string;
  workspaceId: string;
  lineId: string;
};

export type RecentReviewRecord = ReviewSnapshot & {
  id: string;
  lastOpenedAt: number;
};

export type ReviewWorkspaceOverview = {
  activeLine: ReviewLineRecord | null;
  activeSnapshotIsCurrent: boolean;
  currentWorkspace: ReviewWorkspaceRecord | null;
  lines: ReviewLineRecord[];
  recentReviews: RecentReviewRecord[];
  recentWorkspaces: ReviewWorkspaceRecord[];
  starredWorkspaces: ReviewWorkspaceRecord[];
};

export function reviewGameKey(document: GameDocument) {
  return formatGamePath({ ...document, position: 0 });
}

export function reviewGameKeyFromPath(gamePath: string) {
  return reviewGameKey(
    parseGamePath(gamePath.split("?")[0].replace(/^\//, ""), [], []),
  );
}

export function reviewTitle(
  document: GameDocument,
  players: PlayerDocument[] = document.players,
  scores?: readonly number[],
) {
  if (players.length === 0) return "Untitled review";
  const finalScores =
    scores ??
    replayGame({
      ...document,
      position: document.movements.length * MOVEMENT_PARTS,
    }).game.players.map(({ score }) => score);
  return players
    .map(({ name }, index) =>
      index === 0
        ? `${name.trim()} ${finalScores[index] ?? 0}`
        : `${finalScores[index] ?? 0} ${name.trim()}`,
    )
    .join(" – ");
}

export function reviewGamePath(
  document: GameDocument,
  players: PlayerDocument[] = document.players,
) {
  const path = `/${formatGamePath(document)}`;
  const playerNames = players.map(({ name }) => name);
  const playerColors = players.map(({ color }) => color);
  const params = new URLSearchParams();

  if (playerNames.some(Boolean)) {
    params.set("players", playerNames.join(","));
  }
  if (playerColors.length > 0 && playerColors.every(Boolean)) {
    params.set("colors", playerColors.join(","));
  }

  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function reviewSnapshot(
  document: GameDocument,
  players: PlayerDocument[] = document.players,
  scores?: readonly number[],
): ReviewSnapshot {
  const maxPosition = document.movements.length * MOVEMENT_PARTS;

  return {
    gameKey: reviewGameKey(document),
    gamePath: reviewGamePath(document, players),
    lastPosition: Math.min(document.position, maxPosition),
    maxPosition,
    title: reviewTitle(document, players, scores),
  };
}

export function defaultLineLabel(line: ReviewLineRecord) {
  return line.parentId === null
    ? "Original"
    : `Variation at #${line.forkMove ?? 1}`;
}

export function reviewWorkspaceTitle(workspace: ReviewWorkspaceRecord) {
  return workspace.label ?? workspace.title;
}

export function lineMoveCount(line: Pick<ReviewLineRecord, "maxPosition">) {
  return Math.ceil(line.maxPosition / MOVEMENT_PARTS);
}

export function hasReviewMoves(snapshot: Pick<ReviewSnapshot, "maxPosition">) {
  return snapshot.maxPosition > 0;
}

export function recentMoveNumber(review: RecentReviewRecord) {
  const moveCount = Math.ceil(review.maxPosition / MOVEMENT_PARTS);
  if (moveCount === 0) return 1;
  return Math.min(
    moveCount,
    Math.floor(review.lastPosition / MOVEMENT_PARTS) + 1,
  );
}

export function shouldExtendReviewLine(
  line: ReviewLineRecord,
  snapshot: ReviewSnapshot,
  mutationKind: ReviewMutationKind = "edit",
) {
  if (line.gameKey !== snapshot.gameKey) return false;
  if (mutationKind === "manual-tile" && !line.manualTileRun) return false;

  // A placed tile is encoded as a complete movement before the meeple phase.
  // Treat those last two phases as the frontier, while a rewind to the start
  // of that movement remains a genuine branch point.
  return snapshot.lastPosition >= Math.max(0, line.maxPosition - 2);
}

export function manualTileRunAfterMutation(
  line: ReviewLineRecord,
  mutationKind: ReviewMutationKind,
) {
  if (mutationKind === "manual-tile") return true;
  if (mutationKind === "stack-tile") return false;
  return line.manualTileRun ?? false;
}

export function shouldPersistReviewMutation({
  hasWorkspace,
  isFrontierContinuation,
  mutationKind,
}: {
  hasWorkspace: boolean;
  isFrontierContinuation: boolean;
  mutationKind: ReviewMutationKind;
}) {
  return (
    hasWorkspace || mutationKind === "manual-tile" || !isFrontierContinuation
  );
}

export function recentAnalysisOverflow<T extends { updatedAt: number }>(
  analyses: T[],
) {
  return [...analyses]
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .slice(MAX_RECENT_REVIEWS);
}

/** Resolve only within the current analysis; deleted variations are a no-op. */
export function originalLineToggleTarget(
  overview: ReviewWorkspaceOverview,
  gameKey: string,
  lastVariationId?: string,
) {
  const { activeLine, activeSnapshotIsCurrent, currentWorkspace, lines } =
    overview;
  if (
    !activeSnapshotIsCurrent ||
    !activeLine ||
    !currentWorkspace ||
    activeLine.gameKey !== gameKey
  )
    return null;
  const targetId =
    activeLine.parentId === null
      ? lastVariationId
      : currentWorkspace.rootLineId;
  return (
    lines.find(
      (line) =>
        line.id === targetId &&
        line.id !== activeLine.id &&
        line.workspaceId === currentWorkspace.id,
    ) ?? null
  );
}
