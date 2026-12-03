import {
  hasReviewMoves,
  manualTileRunAfterMutation,
  recentAnalysisOverflow,
  type RecentReviewRecord,
  type ReviewLineRecord,
  type ReviewMutationKind,
  type ReviewPathAliasRecord,
  type ReviewSnapshot,
  type ReviewWorkspaceOverview,
  type ReviewWorkspaceRecord,
  shouldExtendReviewLine,
} from "./reviewWorkspaceModel";

const DATABASE_NAME = "carcassonne-sandbox-reviews";
const DATABASE_VERSION = 1;
const WORKSPACES_STORE = "workspaces";
const LINES_STORE = "lines";
const ALIASES_STORE = "pathAliases";
const RECENTS_STORE = "recentReviews";

type WorkspaceMutation = {
  workspaceId: string;
  lineId: string;
};

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result), {
      once: true,
    });
    request.addEventListener("error", () => reject(request.error), {
      once: true,
    });
  });
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.addEventListener("complete", () => resolve(), { once: true });
    transaction.addEventListener(
      "abort",
      () => reject(transaction.error ?? new Error("Transaction aborted")),
      { once: true },
    );
    transaction.addEventListener(
      "error",
      () => reject(transaction.error ?? new Error("Transaction failed")),
      { once: true },
    );
  });
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.addEventListener("upgradeneeded", () => {
      const database = request.result;
      database.createObjectStore(WORKSPACES_STORE, { keyPath: "id" });
      const lines = database.createObjectStore(LINES_STORE, { keyPath: "id" });
      lines.createIndex("workspaceId", "workspaceId");
      database.createObjectStore(ALIASES_STORE, { keyPath: "gameKey" });
      const recentReviews = database.createObjectStore(RECENTS_STORE, {
        keyPath: "id",
      });
      recentReviews.createIndex("lastOpenedAt", "lastOpenedAt");
    });
    request.addEventListener("success", () => resolve(request.result), {
      once: true,
    });
    request.addEventListener("error", () => reject(request.error), {
      once: true,
    });
  });
}

async function withDatabase<T>(
  callback: (database: IDBDatabase) => Promise<T>,
) {
  const database = await openDatabase();
  try {
    return await callback(database);
  } finally {
    database.close();
  }
}

function uniqueId(prefix: string) {
  const randomPart = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${randomPart}`;
}

function lineFromSnapshot(
  snapshot: ReviewSnapshot,
  args: {
    id: string;
    workspaceId: string;
    parentId: string | null;
    forkMove: number | null;
    manualTileRun?: boolean;
    now: number;
  },
): ReviewLineRecord {
  return {
    id: args.id,
    workspaceId: args.workspaceId,
    parentId: args.parentId,
    forkMove: args.forkMove,
    label: null,
    gameKey: snapshot.gameKey,
    gamePath: snapshot.gamePath,
    lastPosition: snapshot.lastPosition,
    maxPosition: snapshot.maxPosition,
    manualTileRun: args.manualTileRun ?? false,
    revision: 1,
    createdAt: args.now,
    updatedAt: args.now,
  };
}

function putAlias(store: IDBObjectStore, line: ReviewLineRecord) {
  const alias: ReviewPathAliasRecord = {
    gameKey: line.gameKey,
    workspaceId: line.workspaceId,
    lineId: line.id,
  };
  store.put(alias);
}

function normalizeWorkspace(workspace: ReviewWorkspaceRecord) {
  return {
    ...workspace,
    // Workspaces created before starring existed were explicitly presented as
    // saved analyses, so preserve them as starred during the migration.
    starred: workspace.starred ?? true,
  };
}

function deleteWorkspaceRecords(
  transaction: IDBTransaction,
  workspaceId: string,
  lines: ReviewLineRecord[],
  aliases: ReviewPathAliasRecord[],
) {
  const linesStore = transaction.objectStore(LINES_STORE);
  const aliasesStore = transaction.objectStore(ALIASES_STORE);
  const lineIds = new Set(
    lines
      .filter((line) => line.workspaceId === workspaceId)
      .map(({ id }) => id),
  );

  transaction.objectStore(WORKSPACES_STORE).delete(workspaceId);
  for (const lineId of lineIds) linesStore.delete(lineId);
  for (const alias of aliases) {
    if (lineIds.has(alias.lineId)) aliasesStore.delete(alias.gameKey);
  }
}

async function pruneRecentAnalyses(transaction: IDBTransaction) {
  const workspaces = (
    (await requestResult(
      transaction.objectStore(WORKSPACES_STORE).getAll(),
    )) as ReviewWorkspaceRecord[]
  ).map(normalizeWorkspace);
  const recents = (await requestResult(
    transaction.objectStore(RECENTS_STORE).getAll(),
  )) as RecentReviewRecord[];
  const unstarredWorkspaces = workspaces.filter(({ starred }) => !starred);
  const recentsStore = transaction.objectStore(RECENTS_STORE);
  for (const recent of recents) {
    if (!hasReviewMoves(recent)) recentsStore.delete(recent.id);
  }
  const overflow = recentAnalysisOverflow([
    ...unstarredWorkspaces.map((workspace) => ({
      id: workspace.id,
      kind: "workspace" as const,
      updatedAt: workspace.updatedAt,
    })),
    ...recents.filter(hasReviewMoves).map((recent) => ({
      id: recent.id,
      kind: "recent" as const,
      updatedAt: recent.lastOpenedAt,
    })),
  ]);

  if (overflow.length === 0) return;

  const lines = (await requestResult(
    transaction.objectStore(LINES_STORE).getAll(),
  )) as ReviewLineRecord[];
  const aliases = (await requestResult(
    transaction.objectStore(ALIASES_STORE).getAll(),
  )) as ReviewPathAliasRecord[];
  for (const item of overflow) {
    if (item.kind === "recent") {
      transaction.objectStore(RECENTS_STORE).delete(item.id);
    } else {
      deleteWorkspaceRecords(transaction, item.id, lines, aliases);
    }
  }
}

async function putRecentSnapshot(
  transaction: IDBTransaction,
  snapshot: ReviewSnapshot,
  now: number,
) {
  const alias = (await requestResult(
    transaction.objectStore(ALIASES_STORE).get(snapshot.gameKey),
  )) as ReviewPathAliasRecord | undefined;
  const store = transaction.objectStore(RECENTS_STORE);
  if (alias) {
    store.delete(snapshot.gameKey);
    const workspacesStore = transaction.objectStore(WORKSPACES_STORE);
    const workspace = (await requestResult(
      workspacesStore.get(alias.workspaceId),
    )) as ReviewWorkspaceRecord | undefined;
    if (workspace) {
      workspacesStore.put({
        ...normalizeWorkspace(workspace),
        title: snapshot.title,
        lastGamePath: snapshot.gamePath,
        updatedAt: now,
      });
    }
    return;
  }

  // Opening a generated game (or discarding a tile) is not played history.
  // Existing workspace aliases above still retain explicitly saved analyses.
  if (!hasReviewMoves(snapshot)) {
    store.delete(snapshot.gameKey);
    return;
  }

  const recent: RecentReviewRecord = {
    ...snapshot,
    id: snapshot.gameKey,
    lastOpenedAt: now,
  };
  store.put(recent);
}

export async function touchRecentReview(
  snapshot: ReviewSnapshot,
  now = Date.now(),
) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [RECENTS_STORE, ALIASES_STORE, WORKSPACES_STORE, LINES_STORE],
      "readwrite",
    );
    await putRecentSnapshot(transaction, snapshot, now);
    await pruneRecentAnalyses(transaction);
    await transactionDone(transaction);
  });
}

export async function replaceRecentReview(
  previousGameKey: string,
  snapshot: ReviewSnapshot,
  now = Date.now(),
) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [RECENTS_STORE, ALIASES_STORE, WORKSPACES_STORE, LINES_STORE],
      "readwrite",
    );
    transaction.objectStore(RECENTS_STORE).delete(previousGameKey);
    await putRecentSnapshot(transaction, snapshot, now);
    await pruneRecentAnalyses(transaction);
    await transactionDone(transaction);
  });
}

export async function loadReviewWorkspaceOverview(
  snapshot: ReviewSnapshot,
): Promise<ReviewWorkspaceOverview> {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [WORKSPACES_STORE, LINES_STORE, ALIASES_STORE, RECENTS_STORE],
      "readonly",
    );
    const workspacesStore = transaction.objectStore(WORKSPACES_STORE);
    const linesStore = transaction.objectStore(LINES_STORE);
    const aliasesStore = transaction.objectStore(ALIASES_STORE);
    const recentsStore = transaction.objectStore(RECENTS_STORE);
    const alias = (await requestResult(aliasesStore.get(snapshot.gameKey))) as
      ReviewPathAliasRecord | undefined;
    const activeLine = alias
      ? ((await requestResult(linesStore.get(alias.lineId))) as
          ReviewLineRecord | undefined)
      : undefined;
    const currentWorkspace = alias
      ? ((await requestResult(workspacesStore.get(alias.workspaceId))) as
          ReviewWorkspaceRecord | undefined)
      : undefined;
    const lines = currentWorkspace
      ? ((await requestResult(
          linesStore.index("workspaceId").getAll(currentWorkspace.id),
        )) as ReviewLineRecord[])
      : [];
    const allWorkspaces = (await requestResult(workspacesStore.getAll())).map(
      normalizeWorkspace,
    ) as ReviewWorkspaceRecord[];
    const recentReviews = (await requestResult(
      recentsStore.getAll(),
    )) as RecentReviewRecord[];
    const allAliases = (await requestResult(
      aliasesStore.getAll(),
    )) as ReviewPathAliasRecord[];
    const savedGameKeys = new Set(allAliases.map(({ gameKey }) => gameKey));
    await transactionDone(transaction);

    return {
      activeLine: activeLine ?? null,
      activeSnapshotIsCurrent: activeLine?.gameKey === snapshot.gameKey,
      currentWorkspace: currentWorkspace ?? null,
      lines: lines.sort((left, right) => left.createdAt - right.createdAt),
      recentReviews: recentReviews
        .filter(
          (review) =>
            hasReviewMoves(review) && !savedGameKeys.has(review.gameKey),
        )
        .sort((left, right) => right.lastOpenedAt - left.lastOpenedAt),
      recentWorkspaces: allWorkspaces
        .filter(({ starred }) => !starred)
        .sort((left, right) => right.updatedAt - left.updatedAt),
      starredWorkspaces: allWorkspaces
        .filter(({ starred }) => starred)
        .sort((left, right) => right.updatedAt - left.updatedAt),
    };
  });
}

export async function createReviewWorkspace(
  snapshot: ReviewSnapshot,
  now = Date.now(),
  starred = false,
): Promise<WorkspaceMutation> {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [WORKSPACES_STORE, LINES_STORE, ALIASES_STORE, RECENTS_STORE],
      "readwrite",
    );
    const workspacesStore = transaction.objectStore(WORKSPACES_STORE);
    const linesStore = transaction.objectStore(LINES_STORE);
    const aliasesStore = transaction.objectStore(ALIASES_STORE);
    const existingAlias = (await requestResult(
      aliasesStore.get(snapshot.gameKey),
    )) as ReviewPathAliasRecord | undefined;

    if (existingAlias) {
      const existingWorkspace = (await requestResult(
        workspacesStore.get(existingAlias.workspaceId),
      )) as ReviewWorkspaceRecord | undefined;
      if (existingWorkspace) {
        if (starred) {
          workspacesStore.put({
            ...normalizeWorkspace(existingWorkspace),
            starred: true,
            updatedAt: now,
          });
        }
        await transactionDone(transaction);
        return {
          workspaceId: existingAlias.workspaceId,
          lineId: existingAlias.lineId,
        };
      }

      // Recover from an interrupted deletion or older database state where an
      // alias survived after its workspace was removed.
      aliasesStore.delete(snapshot.gameKey);
    }

    const workspaceId = uniqueId("review");
    const lineId = uniqueId("line");
    const rootLine = lineFromSnapshot(snapshot, {
      id: lineId,
      workspaceId,
      parentId: null,
      forkMove: null,
      now,
    });
    const workspace: ReviewWorkspaceRecord = {
      id: workspaceId,
      rootLineId: lineId,
      title: snapshot.title,
      lineCount: 1,
      lastGamePath: snapshot.gamePath,
      lastLineId: lineId,
      starred,
      createdAt: now,
      updatedAt: now,
    };

    workspacesStore.put(workspace);
    linesStore.put(rootLine);
    putAlias(aliasesStore, rootLine);
    transaction.objectStore(RECENTS_STORE).delete(snapshot.gameKey);
    await pruneRecentAnalyses(transaction);
    await transactionDone(transaction);
    return { workspaceId, lineId };
  });
}

export async function recordReviewMutation(
  before: ReviewSnapshot,
  after: ReviewSnapshot,
  forkMove: number,
  mutationKind: ReviewMutationKind = "edit",
  now = Date.now(),
): Promise<WorkspaceMutation> {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [WORKSPACES_STORE, LINES_STORE, ALIASES_STORE, RECENTS_STORE],
      "readwrite",
    );
    const workspacesStore = transaction.objectStore(WORKSPACES_STORE);
    const linesStore = transaction.objectStore(LINES_STORE);
    const aliasesStore = transaction.objectStore(ALIASES_STORE);
    const beforeAlias = (await requestResult(
      aliasesStore.get(before.gameKey),
    )) as ReviewPathAliasRecord | undefined;

    let workspace: ReviewWorkspaceRecord;
    let parentLine: ReviewLineRecord;
    if (beforeAlias) {
      const loadedWorkspace = (await requestResult(
        workspacesStore.get(beforeAlias.workspaceId),
      )) as ReviewWorkspaceRecord | undefined;
      const loadedLine = (await requestResult(
        linesStore.get(beforeAlias.lineId),
      )) as ReviewLineRecord | undefined;
      if (!loadedWorkspace || !loadedLine) {
        throw new Error("Review workspace is incomplete");
      }
      workspace = loadedWorkspace;
      parentLine = loadedLine;
    } else {
      const workspaceId = uniqueId("review");
      const lineId = uniqueId("line");
      parentLine = lineFromSnapshot(before, {
        id: lineId,
        workspaceId,
        parentId: null,
        forkMove: null,
        now,
      });
      workspace = {
        id: workspaceId,
        rootLineId: lineId,
        title: before.title,
        lineCount: 1,
        lastGamePath: before.gamePath,
        lastLineId: lineId,
        starred: false,
        createdAt: now,
        updatedAt: now,
      };
      linesStore.put(parentLine);
      putAlias(aliasesStore, parentLine);
    }

    const existingAfterAlias = (await requestResult(
      aliasesStore.get(after.gameKey),
    )) as ReviewPathAliasRecord | undefined;
    if (existingAfterAlias?.workspaceId === workspace.id) {
      workspace = {
        ...workspace,
        lastGamePath: after.gamePath,
        lastLineId: existingAfterAlias.lineId,
        title: after.title,
        updatedAt: now,
      };
      workspacesStore.put(workspace);
      transaction.objectStore(RECENTS_STORE).delete(before.gameKey);
      transaction.objectStore(RECENTS_STORE).delete(after.gameKey);
      await transactionDone(transaction);
      return {
        workspaceId: workspace.id,
        lineId: existingAfterAlias.lineId,
      };
    }

    const canExtendParent = shouldExtendReviewLine(
      parentLine,
      before,
      mutationKind,
    );
    const manualTileRun = manualTileRunAfterMutation(parentLine, mutationKind);
    let nextLine: ReviewLineRecord;
    if (canExtendParent) {
      nextLine = {
        ...parentLine,
        gameKey: after.gameKey,
        gamePath: after.gamePath,
        lastPosition: after.lastPosition,
        maxPosition: after.maxPosition,
        manualTileRun,
        revision: parentLine.revision + 1,
        updatedAt: now,
      };
    } else {
      nextLine = lineFromSnapshot(after, {
        id: uniqueId("line"),
        workspaceId: workspace.id,
        parentId: parentLine.id,
        forkMove,
        manualTileRun,
        now,
      });
      workspace = { ...workspace, lineCount: workspace.lineCount + 1 };
    }

    linesStore.put(nextLine);
    putAlias(aliasesStore, nextLine);
    workspace = {
      ...workspace,
      title: after.title,
      lastGamePath: after.gamePath,
      lastLineId: nextLine.id,
      updatedAt: now,
    };
    workspacesStore.put(workspace);
    transaction.objectStore(RECENTS_STORE).delete(before.gameKey);
    transaction.objectStore(RECENTS_STORE).delete(after.gameKey);
    await pruneRecentAnalyses(transaction);
    await transactionDone(transaction);
    return { workspaceId: workspace.id, lineId: nextLine.id };
  });
}

/** Save a cursor without pruning or loading the analysis overview. */
export async function saveReviewPosition(snapshot: ReviewSnapshot) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [WORKSPACES_STORE, LINES_STORE, ALIASES_STORE, RECENTS_STORE],
      "readwrite",
    );
    const alias = (await requestResult(
      transaction.objectStore(ALIASES_STORE).get(snapshot.gameKey),
    )) as ReviewPathAliasRecord | undefined;
    const now = Date.now();
    if (alias) {
      const lines = transaction.objectStore(LINES_STORE);
      const line = (await requestResult(lines.get(alias.lineId))) as
        ReviewLineRecord | undefined;
      // An old path alias may refer to a line that has since been extended.
      if (line?.gameKey === snapshot.gameKey) {
        lines.put({
          ...line,
          gamePath: snapshot.gamePath,
          lastPosition: snapshot.lastPosition,
        });
        const workspaces = transaction.objectStore(WORKSPACES_STORE);
        const workspace = (await requestResult(
          workspaces.get(line.workspaceId),
        )) as ReviewWorkspaceRecord | undefined;
        if (workspace) {
          workspaces.put({
            ...workspace,
            title: snapshot.title,
            lastGamePath: snapshot.gamePath,
            lastLineId: line.id,
            updatedAt: now,
          });
        }
      }
    } else {
      const recents = transaction.objectStore(RECENTS_STORE);
      const recent = (await requestResult(recents.get(snapshot.gameKey))) as
        RecentReviewRecord | undefined;
      if (recent) {
        recents.put({ ...snapshot, id: recent.id, lastOpenedAt: now });
      }
    }
    await transactionDone(transaction);
  });
}

/** Resolve a clicked entry's latest cursor without loading the full history. */
export async function savedReviewGamePath(gameKey: string) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [LINES_STORE, ALIASES_STORE, RECENTS_STORE],
      "readonly",
    );
    const alias = (await requestResult(
      transaction.objectStore(ALIASES_STORE).get(gameKey),
    )) as ReviewPathAliasRecord | undefined;
    const record = alias
      ? ((await requestResult(
          transaction.objectStore(LINES_STORE).get(alias.lineId),
        )) as ReviewLineRecord | undefined)
      : ((await requestResult(
          transaction.objectStore(RECENTS_STORE).get(gameKey),
        )) as RecentReviewRecord | undefined);
    await transactionDone(transaction);
    return record?.gamePath;
  });
}

export async function renameReviewLine(lineId: string, label: string | null) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(LINES_STORE, "readwrite");
    const store = transaction.objectStore(LINES_STORE);
    const line = (await requestResult(store.get(lineId))) as
      ReviewLineRecord | undefined;
    if (line) {
      store.put({
        ...line,
        label: label?.trim() || null,
        updatedAt: Date.now(),
      });
    }
    await transactionDone(transaction);
  });
}

export async function renameReviewWorkspace(
  workspaceId: string,
  label: string | null,
) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(WORKSPACES_STORE, "readwrite");
    const store = transaction.objectStore(WORKSPACES_STORE);
    const workspace = (await requestResult(store.get(workspaceId))) as
      ReviewWorkspaceRecord | undefined;
    if (workspace) {
      store.put({ ...workspace, label: label?.trim() || null });
    }
    await transactionDone(transaction);
  });
}

export async function setReviewWorkspaceStarred(
  workspaceId: string,
  starred: boolean,
  now = Date.now(),
) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [WORKSPACES_STORE, LINES_STORE, ALIASES_STORE, RECENTS_STORE],
      "readwrite",
    );
    const store = transaction.objectStore(WORKSPACES_STORE);
    const workspace = (await requestResult(store.get(workspaceId))) as
      ReviewWorkspaceRecord | undefined;
    if (workspace) {
      store.put({
        ...normalizeWorkspace(workspace),
        starred,
        updatedAt: now,
      });
      if (!starred) await pruneRecentAnalyses(transaction);
    }
    await transactionDone(transaction);
  });
}

export async function deleteReviewWorkspace(workspaceId: string) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(
      [WORKSPACES_STORE, LINES_STORE, ALIASES_STORE],
      "readwrite",
    );
    const linesStore = transaction.objectStore(LINES_STORE);
    const aliasesStore = transaction.objectStore(ALIASES_STORE);
    const lines = (await requestResult(
      linesStore.index("workspaceId").getAll(workspaceId),
    )) as ReviewLineRecord[];
    const lineIds = new Set(lines.map(({ id }) => id));
    const aliases = (await requestResult(
      aliasesStore.getAll(),
    )) as ReviewPathAliasRecord[];

    transaction.objectStore(WORKSPACES_STORE).delete(workspaceId);
    for (const line of lines) linesStore.delete(line.id);
    for (const alias of aliases) {
      if (lineIds.has(alias.lineId)) aliasesStore.delete(alias.gameKey);
    }
    await transactionDone(transaction);
  });
}

export async function deleteRecentReview(reviewId: string) {
  return withDatabase(async (database) => {
    const transaction = database.transaction(RECENTS_STORE, "readwrite");
    transaction.objectStore(RECENTS_STORE).delete(reviewId);
    await transactionDone(transaction);
  });
}
