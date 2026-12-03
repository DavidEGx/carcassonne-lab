import { expect, test, vi } from "vitest";
import { createReviewPositionTracker } from "./reviewPositionTracker";
import type { ReviewSnapshot } from "./reviewWorkspaceModel";

function snapshot(position: number, gameKey = "game"): ReviewSnapshot {
  return {
    gameKey,
    gamePath: `/${gameKey}/${position}`,
    lastPosition: position,
    maxPosition: 213,
    title: "Rowan 8 – 6 Sage",
  };
}

test("71 next moves and rewinding do no persistence work until leaving", async () => {
  const persist = vi.fn().mockResolvedValue(undefined);
  const tracker = createReviewPositionTracker(persist);
  for (let move = 0; move <= 71; move++) {
    await tracker.remember(snapshot(move * 3));
  }
  await tracker.remember(snapshot(90));
  expect(persist).not.toHaveBeenCalled();
  await tracker.flush();
  expect(persist).toHaveBeenCalledExactlyOnceWith(snapshot(90));
});

test("switching variations saves the outgoing position without saving the incoming one", async () => {
  const persist = vi.fn().mockResolvedValue(undefined);
  const tracker = createReviewPositionTracker(persist);
  await tracker.remember(snapshot(0));
  await tracker.remember(snapshot(90));
  await tracker.remember(snapshot(12, "variation"));
  expect(persist).toHaveBeenCalledExactlyOnceWith(snapshot(90));
  await tracker.remember(snapshot(30, "variation"));
  await tracker.flush();
  expect(persist).toHaveBeenLastCalledWith(snapshot(30, "variation"));
});

test("clicking away then leaving does not duplicate the same position save", async () => {
  const persist = vi.fn().mockResolvedValue(undefined);
  const tracker = createReviewPositionTracker(persist);
  await tracker.remember(snapshot(93));
  await tracker.flush();
  await tracker.remember(snapshot(12, "variation"));
  expect(persist).toHaveBeenCalledTimes(1);
  await tracker.flush();
  await tracker.flush();
  expect(persist).toHaveBeenCalledTimes(2);
});

test("a failed save can be retried without losing the current position", async () => {
  const persist = vi
    .fn()
    .mockRejectedValueOnce(new Error("Database unavailable"))
    .mockResolvedValue(undefined);
  const tracker = createReviewPositionTracker(persist);
  await tracker.remember(snapshot(93));
  await expect(tracker.flush()).rejects.toThrow("Database unavailable");
  await tracker.flush();
  expect(persist).toHaveBeenCalledTimes(2);
  expect(persist).toHaveBeenLastCalledWith(snapshot(93));
});

test("pending saves finish in order when quickly switching between variations", async () => {
  const persisted: string[] = [];
  let finishFirst!: () => void;
  const firstSave = new Promise<void>((resolve) => {
    finishFirst = resolve;
  });
  const tracker = createReviewPositionTracker(async (snapshot) => {
    if (snapshot.gameKey === "game") await firstSave;
    persisted.push(snapshot.gameKey);
  });
  await tracker.remember(snapshot(93));
  const first = tracker.remember(snapshot(12, "variation"));
  const second = tracker.remember(snapshot(30, "other"));
  finishFirst();
  await Promise.all([first, second]);
  expect(persisted).toEqual(["game", "variation"]);
});
