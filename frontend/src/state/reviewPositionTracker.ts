import type { ReviewSnapshot } from "./reviewWorkspaceModel";

/** Keep cursor changes in memory until the user switches or leaves a review. */
export function createReviewPositionTracker(
  persist: (snapshot: ReviewSnapshot) => Promise<void>,
) {
  let current: ReviewSnapshot | undefined;
  let lastRequested: ReviewSnapshot | undefined;
  let saving = Promise.resolve();

  const flush = () => {
    const snapshot = current;
    if (!snapshot || snapshot === lastRequested) return saving;
    lastRequested = snapshot;
    saving = saving
      .catch(() => {})
      .then(() => persist(snapshot))
      .catch((error: unknown) => {
        if (lastRequested === snapshot) lastRequested = undefined;
        throw error;
      });
    return saving;
  };

  return {
    flush,
    remember(snapshot: ReviewSnapshot) {
      const saved =
        current && current.gameKey !== snapshot.gameKey
          ? flush()
          : Promise.resolve();
      current = snapshot;
      return saved;
    },
  };
}
