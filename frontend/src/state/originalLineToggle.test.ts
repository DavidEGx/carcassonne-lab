import { describe, expect, it } from "vitest";
import {
  originalLineToggleTarget,
  type ReviewLineRecord,
  type ReviewWorkspaceOverview,
} from "./reviewWorkspaceModel";

const root = {
  id: "root",
  workspaceId: "game",
  parentId: null,
  gameKey: "original",
  gamePath: "/original",
} as ReviewLineRecord;
const variation = {
  id: "variation",
  workspaceId: "game",
  parentId: "root",
  gameKey: "var",
  gamePath: "/var",
} as ReviewLineRecord;
const nested = {
  ...variation,
  id: "nested",
  parentId: "variation",
  gameKey: "nested",
};
function overview(activeLine = variation): ReviewWorkspaceOverview {
  return {
    activeLine,
    activeSnapshotIsCurrent: true,
    currentWorkspace: { id: "game", rootLineId: "root" },
    lines: [root, variation, nested],
  } as ReviewWorkspaceOverview;
}

describe("original/variation toggle", () => {
  it("returns directly to the original even from a nested variation", () => {
    expect(originalLineToggleTarget(overview(), "var")).toBe(root);
    expect(originalLineToggleTarget(overview(nested), "nested")).toBe(root);
  });
  it("restores the last viewed variation from the original", () => {
    expect(
      originalLineToggleTarget(overview(root), "original", "variation"),
    ).toBe(variation);
    expect(originalLineToggleTarget(overview(root), "original", "nested")).toBe(
      nested,
    );
  });
  it("does nothing for absent/deleted variations or stale/different games", () => {
    expect(originalLineToggleTarget(overview(root), "original")).toBeNull();
    expect(
      originalLineToggleTarget(overview(root), "original", "deleted"),
    ).toBeNull();
    expect(originalLineToggleTarget(overview(), "other-game")).toBeNull();
    expect(
      originalLineToggleTarget(
        { ...overview(), activeSnapshotIsCurrent: false },
        "var",
      ),
    ).toBeNull();
    expect(
      originalLineToggleTarget(
        { ...overview(), currentWorkspace: null },
        "var",
      ),
    ).toBeNull();
  });
});
