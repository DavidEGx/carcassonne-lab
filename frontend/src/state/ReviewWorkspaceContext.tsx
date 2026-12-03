import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router";
import { useGameDocument } from "./GameContext";
import { useGameUi } from "./GameContext";
import {
  createReviewWorkspace,
  deleteRecentReview,
  deleteReviewWorkspace,
  loadReviewWorkspaceOverview,
  recordReviewMutation,
  replaceRecentReview,
  renameReviewLine,
  renameReviewWorkspace,
  setReviewWorkspaceStarred,
  saveReviewPosition,
  savedReviewGamePath,
  touchRecentReview,
} from "./reviewWorkspaceStore";
import {
  originalLineToggleTarget,
  reviewSnapshot,
  reviewGameKeyFromPath,
  type ReviewMutationKind,
  type ReviewSnapshot,
  type ReviewWorkspaceOverview,
} from "./reviewWorkspaceModel";
import { createReviewPositionTracker } from "./reviewPositionTracker";

const EMPTY_OVERVIEW: ReviewWorkspaceOverview = {
  activeLine: null,
  activeSnapshotIsCurrent: false,
  currentWorkspace: null,
  lines: [],
  recentReviews: [],
  recentWorkspaces: [],
  starredWorkspaces: [],
};

type ReviewWorkspaceContextType = ReviewWorkspaceOverview & {
  isLoading: boolean;
  persistenceAvailable: boolean;
  starReview: (review: ReviewSnapshot) => Promise<void>;
  setWorkspaceStarred: (workspaceId: string, starred: boolean) => Promise<void>;
  recordMutation: (
    before: ReviewSnapshot,
    after: ReviewSnapshot,
    forkMove: number,
    mutationKind?: ReviewMutationKind,
  ) => void;
  openGamePath: (gamePath: string) => void;
  toggleOriginalLine: () => boolean;
  renameLine: (lineId: string, label: string | null) => Promise<void>;
  renameAnalysis: (
    analysis: string | ReviewSnapshot,
    label: string | null,
  ) => Promise<void>;
  removeRecentReview: (reviewId: string) => Promise<void>;
  removeWorkspace: (workspaceId: string) => Promise<void>;
};

const ReviewWorkspaceContext = createContext<ReviewWorkspaceContextType>({
  ...EMPTY_OVERVIEW,
  isLoading: true,
  persistenceAvailable: true,
  starReview: async () => {},
  setWorkspaceStarred: async () => {},
  recordMutation: () => {},
  openGamePath: () => {},
  toggleOriginalLine: () => false,
  renameLine: async () => {},
  renameAnalysis: async () => {},
  removeRecentReview: async () => {},
  removeWorkspace: async () => {},
});

const CHANNEL_NAME = "carcassonne-sandbox-review-workspaces";

export function useReviewWorkspace() {
  return useContext(ReviewWorkspaceContext);
}

export default function ReviewWorkspaceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { document, game, lastPositionScores } = useGameDocument();
  const { annotations, moveRatings } = useGameUi();
  const location = useLocation();
  const navigate = useNavigate();
  const snapshot = useMemo(
    () => reviewSnapshot(document, game.players, lastPositionScores),
    [document, game.players, lastPositionScores],
  );
  const snapshotRef = useRef(snapshot);
  const [overview, setOverview] =
    useState<ReviewWorkspaceOverview>(EMPTY_OVERVIEW);
  const [isLoading, setIsLoading] = useState(true);
  const [persistenceAvailable, setPersistenceAvailable] = useState(true);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const autoSaveRequestedRef = useRef(new Set<string>());
  const currentWorkspaceId = overview.currentWorkspace?.id;
  const lastVariationRef = useRef(new Map<string, string>());

  useEffect(() => {
    if (
      overview.activeSnapshotIsCurrent &&
      overview.activeLine?.parentId &&
      currentWorkspaceId
    ) {
      lastVariationRef.current.set(currentWorkspaceId, overview.activeLine.id);
    }
  }, [
    currentWorkspaceId,
    overview.activeLine,
    overview.activeSnapshotIsCurrent,
  ]);
  const previousRecentGameKey = (
    location.state as { previousRecentGameKey?: string } | null
  )?.previousRecentGameKey;
  const mountedRef = useRef(false);
  const previousRecentGameKeyRef = useRef(previousRecentGameKey);

  useEffect(() => {
    previousRecentGameKeyRef.current = previousRecentGameKey;
  }, [previousRecentGameKey]);

  const refresh = useCallback(async () => {
    try {
      const nextOverview = await loadReviewWorkspaceOverview(
        snapshotRef.current,
      );
      setOverview(nextOverview);
      setPersistenceAvailable(true);
      return nextOverview;
    } catch {
      setPersistenceAvailable(false);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const notifyOtherTabs = useCallback(() => {
    channelRef.current?.postMessage({ type: "review-workspaces-changed" });
  }, []);

  useEffect(() => {
    if (!("BroadcastChannel" in globalThis)) return;
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channelRef.current = channel;
    channel.addEventListener("message", () => void refresh());
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [refresh]);

  const registerReview = useCallback(
    async (snapshot: ReviewSnapshot, previousRecentGameKey?: string) => {
      const isCurrent = () =>
        mountedRef.current && snapshot.gameKey === snapshotRef.current.gameKey;
      try {
        if (previousRecentGameKey) {
          await replaceRecentReview(previousRecentGameKey, snapshot);
        } else {
          await touchRecentReview(snapshot);
        }
        if (isCurrent()) await saveReviewPosition(snapshotRef.current);
        if (isCurrent()) await refresh();
      } catch {
        if (isCurrent()) setPersistenceAvailable(false);
      } finally {
        if (isCurrent()) setIsLoading(false);
      }
    },
    [refresh],
  );

  const positionTracker = useMemo(
    () => createReviewPositionTracker(saveReviewPosition),
    [],
  );

  const reportSaveFailure = useCallback(() => {
    if (mountedRef.current) setPersistenceAvailable(false);
  }, []);

  useEffect(() => {
    snapshotRef.current = snapshot;
    void positionTracker.remember(snapshot).catch(reportSaveFailure);
  }, [positionTracker, reportSaveFailure, snapshot]);

  useEffect(() => {
    mountedRef.current = true;
    const flush = () => {
      void positionTracker.flush().catch(reportSaveFailure);
    };
    const flushWhenHidden = () => {
      if (window.document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    window.document.addEventListener("visibilitychange", flushWhenHidden);

    return () => {
      mountedRef.current = false;
      flush();
      window.removeEventListener("pagehide", flush);
      window.document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, [positionTracker, reportSaveFailure]);

  useEffect(() => {
    setIsLoading(true);
    void registerReview(snapshotRef.current, previousRecentGameKeyRef.current);
  }, [registerReview, snapshot.gameKey, snapshot.title]);

  const createCurrentWorkspace = useCallback(async () => {
    try {
      await createReviewWorkspace(snapshotRef.current);
      await refresh();
      notifyOtherTabs();
    } catch {
      setPersistenceAvailable(false);
    }
  }, [notifyOtherTabs, refresh]);

  useEffect(() => {
    const hasMarkup =
      annotations.length > 0 || Object.keys(moveRatings).length > 0;
    if (
      !hasMarkup ||
      isLoading ||
      overview.currentWorkspace ||
      autoSaveRequestedRef.current.has(snapshot.gameKey)
    ) {
      return;
    }

    autoSaveRequestedRef.current.add(snapshot.gameKey);
    void createCurrentWorkspace();
  }, [
    annotations.length,
    isLoading,
    moveRatings,
    overview.currentWorkspace,
    createCurrentWorkspace,
    snapshot.gameKey,
  ]);

  const recordMutation = useCallback(
    (
      before: ReviewSnapshot,
      after: ReviewSnapshot,
      forkMove: number,
      mutationKind: ReviewMutationKind = "edit",
    ) => {
      void (async () => {
        try {
          await recordReviewMutation(before, after, forkMove, mutationKind);
          await refresh();
          notifyOtherTabs();
        } catch {
          setPersistenceAvailable(false);
        }
      })();
    },
    [notifyOtherTabs, refresh],
  );

  const openGamePath = useCallback(
    (gamePath: string) => {
      void (async () => {
        let target = gamePath;
        try {
          await positionTracker.flush();
          const gameKey = reviewGameKeyFromPath(gamePath);
          target =
            gameKey === snapshotRef.current.gameKey
              ? snapshotRef.current.gamePath
              : ((await savedReviewGamePath(gameKey)) ?? gamePath);
        } catch {
          reportSaveFailure();
        }
        navigate(target, { state: { reviewLineSwitch: true } });
      })();
    },
    [navigate, positionTracker, reportSaveFailure],
  );

  const toggleOriginalLine = useCallback(() => {
    if (isLoading) return false;
    const { activeLine, currentWorkspace } = overview;
    const target = originalLineToggleTarget(
      overview,
      snapshot.gameKey,
      currentWorkspace
        ? lastVariationRef.current.get(currentWorkspace.id)
        : undefined,
    );
    if (!target || !activeLine || !currentWorkspace) return false;
    if (activeLine.parentId !== null)
      lastVariationRef.current.set(currentWorkspace.id, activeLine.id);
    openGamePath(target.gamePath);
    return true;
  }, [isLoading, openGamePath, overview, snapshot.gameKey]);

  const renameLine = useCallback(
    async (lineId: string, label: string | null) => {
      try {
        await renameReviewLine(lineId, label);
        if (!(await refresh()))
          throw new Error("Unable to reload renamed line");
        notifyOtherTabs();
      } catch (error) {
        setPersistenceAvailable(false);
        throw error;
      }
    },
    [notifyOtherTabs, refresh],
  );

  const renameAnalysis = useCallback(
    async (analysis: string | ReviewSnapshot, label: string | null) => {
      try {
        const workspaceId =
          typeof analysis === "string"
            ? analysis
            : (await createReviewWorkspace(analysis)).workspaceId;
        await renameReviewWorkspace(workspaceId, label);
        if (!(await refresh()))
          throw new Error("Unable to reload renamed analysis");
        notifyOtherTabs();
      } catch (error) {
        setPersistenceAvailable(false);
        throw error;
      }
    },
    [notifyOtherTabs, refresh],
  );

  const removeWorkspace = useCallback(
    async (workspaceId: string) => {
      try {
        await deleteReviewWorkspace(workspaceId);
        if (currentWorkspaceId === workspaceId) {
          await touchRecentReview(snapshotRef.current);
        }
        await refresh();
        notifyOtherTabs();
      } catch {
        setPersistenceAvailable(false);
      }
    },
    [currentWorkspaceId, notifyOtherTabs, refresh],
  );

  const removeRecentReview = useCallback(
    async (reviewId: string) => {
      try {
        await deleteRecentReview(reviewId);
        await refresh();
        notifyOtherTabs();
      } catch {
        setPersistenceAvailable(false);
      }
    },
    [notifyOtherTabs, refresh],
  );

  const starReview = useCallback(
    async (review: ReviewSnapshot) => {
      try {
        await createReviewWorkspace(review, Date.now(), true);
        await refresh();
        notifyOtherTabs();
      } catch {
        setPersistenceAvailable(false);
      }
    },
    [notifyOtherTabs, refresh],
  );

  const setWorkspaceStarred = useCallback(
    async (workspaceId: string, starred: boolean) => {
      try {
        await setReviewWorkspaceStarred(workspaceId, starred);
        await refresh();
        notifyOtherTabs();
      } catch {
        setPersistenceAvailable(false);
      }
    },
    [notifyOtherTabs, refresh],
  );

  return (
    <ReviewWorkspaceContext.Provider
      value={{
        ...overview,
        isLoading,
        persistenceAvailable,
        starReview,
        setWorkspaceStarred,
        recordMutation,
        openGamePath,
        toggleOriginalLine,
        renameLine,
        renameAnalysis,
        removeRecentReview,
        removeWorkspace,
      }}
    >
      {children}
    </ReviewWorkspaceContext.Provider>
  );
}
