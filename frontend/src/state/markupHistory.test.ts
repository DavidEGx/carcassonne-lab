import { describe, expect, it } from "vitest";
import type { DrawingAnnotation } from "../components/drawingAnnotations";
import {
  commitMarkup,
  createMarkupHistory,
  redoMarkup,
  undoMarkup,
} from "./markupHistory";

const arrow: DrawingAnnotation = {
  id: "arrow-1",
  type: "arrow",
  color: "#d5423d",
  from: { x: 10, y: 20 },
  to: { x: 30, y: 40 },
};

describe("markup history", () => {
  it("undoes and redoes move ratings", () => {
    const initial = createMarkupHistory({ annotations: [], moveRatings: {} });
    const rated = commitMarkup(initial, (current) => ({
      ...current,
      moveRatings: { 2: "questionable" },
    }));

    expect(undoMarkup(rated).present.moveRatings).toEqual({});
    expect(redoMarkup(undoMarkup(rated)).present.moveRatings).toEqual({
      2: "questionable",
    });
  });

  it("keeps annotation and rating changes in one ordered history", () => {
    const initial = createMarkupHistory({ annotations: [], moveRatings: {} });
    const rated = commitMarkup(initial, (current) => ({
      ...current,
      moveRatings: { 0: "terrible" },
    }));
    const annotated = commitMarkup(rated, (current) => ({
      ...current,
      annotations: [arrow],
    }));

    const withoutArrow = undoMarkup(annotated);
    expect(withoutArrow.present).toEqual({
      annotations: [],
      moveRatings: { 0: "terrible" },
    });
    expect(undoMarkup(withoutArrow).present).toEqual({
      annotations: [],
      moveRatings: {},
    });
  });

  it("clears redo history after a new markup change", () => {
    const initial = createMarkupHistory({ annotations: [], moveRatings: {} });
    const rated = commitMarkup(initial, (current) => ({
      ...current,
      moveRatings: { 0: "bad" },
    }));
    const undone = undoMarkup(rated);
    const replaced = commitMarkup(undone, (current) => ({
      ...current,
      annotations: [arrow],
    }));

    expect(replaced.future).toEqual([]);
    expect(redoMarkup(replaced)).toBe(replaced);
  });
});
