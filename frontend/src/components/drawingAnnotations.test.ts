import { describe, expect, it } from "vitest";
import {
  annotationDistance,
  arrowBendPoint,
  arrowBezierControl,
  drawingColorName,
  featureCellsIncludingCorners,
  featureLabelPoint,
  nextDrawingColor,
  pointsToPath,
  sameFeatureCells,
  translateAnnotation,
  type DrawingAnnotation,
} from "./drawingAnnotations";

describe("nextDrawingColor", () => {
  it("cycles through drawing colors and wraps to the beginning", () => {
    expect(nextDrawingColor("#d5423d")).toBe("#ffd400");
    expect(nextDrawingColor("#a855f7")).toBe("#ffffff");
  });

  it("starts at the first color when the current color is unknown", () => {
    expect(nextDrawingColor("not-a-palette-color")).toBe("#ffffff");
  });
});

describe("drawingColorName", () => {
  it("describes white as auto only when requested by the feature tool", () => {
    expect(drawingColorName("#ffffff", true)).toBe("auto");
    expect(drawingColorName("#ffffff")).toBe("white");
    expect(drawingColorName("#d5423d", true)).toBe("red");
  });
});

describe("translateAnnotation", () => {
  it("moves both ends of an arrow", () => {
    const arrow: DrawingAnnotation = {
      id: "arrow",
      type: "arrow",
      color: "red",
      from: { x: 10, y: 20 },
      to: { x: 30, y: 40 },
    };

    expect(translateAnnotation(arrow, 5, -3)).toMatchObject({
      from: { x: 15, y: 17 },
      to: { x: 35, y: 37 },
    });
  });

  it("moves every point in a freehand stroke", () => {
    const pen: DrawingAnnotation = {
      id: "pen",
      type: "pen",
      color: "blue",
      points: [
        { x: 1, y: 2 },
        { x: 3, y: 4 },
      ],
    };

    expect(translateAnnotation(pen, 2, 3)).toMatchObject({
      points: [
        { x: 3, y: 5 },
        { x: 5, y: 7 },
      ],
    });
  });

  it("moves an explicitly bent arrow without changing its shape", () => {
    const arrow: DrawingAnnotation = {
      id: "bent-arrow",
      type: "arrow",
      color: "red",
      from: { x: 10, y: 20 },
      bend: { x: 25, y: 8 },
      to: { x: 40, y: 20 },
    };

    expect(translateAnnotation(arrow, 5, -3)).toMatchObject({
      from: { x: 15, y: 17 },
      bend: { x: 30, y: 5 },
      to: { x: 45, y: 17 },
    });
  });

  it("moves a bent correction without changing its shape", () => {
    const correction: DrawingAnnotation = {
      id: "bent-correction",
      type: "correction",
      color: "blue",
      from: { x: 10, y: 20 },
      bend: { x: 25, y: 8 },
      to: { x: 40, y: 20 },
      subject: "tile",
    };

    expect(translateAnnotation(correction, 5, -3)).toMatchObject({
      from: { x: 15, y: 17 },
      bend: { x: 30, y: 5 },
      to: { x: 45, y: 17 },
    });
  });

  it("moves a feature anchor with its highlighted cells", () => {
    const feature: DrawingAnnotation = {
      id: "feature",
      type: "feature",
      color: "yellow",
      anchor: { x: 15, y: 25 },
      cells: [{ x: 10, y: 20 }],
      featureKind: "standard",
      score: 1,
    };

    expect(translateAnnotation(feature, 5, -3)).toMatchObject({
      anchor: { x: 20, y: 22 },
      cells: [{ x: 15, y: 17 }],
    });
  });
});

describe("pointsToPath", () => {
  it("builds a smooth path through drawing points", () => {
    expect(
      pointsToPath([
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 10 },
      ]),
    ).toBe("M 0 0 Q 0 0 5 5 Q 10 10 15 10");
  });
});

describe("annotationDistance", () => {
  it("returns the straight-line distance between points", () => {
    expect(annotationDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe("arrow bend geometry", () => {
  it("preserves the automatic curve for arrows without an explicit bend", () => {
    const arrow = {
      id: "arrow",
      type: "arrow" as const,
      color: "red",
      from: { x: 0, y: 0 },
      to: { x: 100, y: 0 },
    };

    expect(arrowBendPoint(arrow)).toEqual({ x: 50, y: 9 });
    expect(arrowBezierControl(arrow)).toEqual({ x: 50, y: 18 });
  });

  it("derives a control point whose curve passes through the dragged bend", () => {
    const arrow = {
      id: "arrow",
      type: "arrow" as const,
      color: "red",
      from: { x: 0, y: 0 },
      bend: { x: 50, y: 30 },
      to: { x: 100, y: 0 },
    };
    const control = arrowBezierControl(arrow);
    const midpoint = {
      x: arrow.from.x * 0.25 + control.x * 0.5 + arrow.to.x * 0.25,
      y: arrow.from.y * 0.25 + control.y * 0.5 + arrow.to.y * 0.25,
    };

    expect(control).toEqual({ x: 50, y: 60 });
    expect(midpoint).toEqual(arrow.bend);
  });

  it("uses the same bend geometry for correction arrows", () => {
    const correction = {
      id: "correction",
      type: "correction" as const,
      color: "blue",
      from: { x: 0, y: 0 },
      bend: { x: 50, y: -20 },
      to: { x: 100, y: 0 },
      subject: "tile" as const,
    };

    expect(arrowBendPoint(correction)).toEqual(correction.bend);
    expect(arrowBezierControl(correction)).toEqual({ x: 50, y: -40 });
  });
});

describe("featureCellsIncludingCorners", () => {
  const tileCells = [
    ["F1", "F1", "C2", "C2", "C2"],
    ["F1", "F1", "C2", "C2", "C2"],
    ["F1", "F1", "R3", "F4", "F4"],
    ["F1", "F1", "R3", "F4", "F4"],
    ["F1", "F1", "R3", "F4", "F4"],
  ];

  it("adds corners with the same tile-local label as the feature", () => {
    const cells = featureCellsIncludingCorners(tileCells, ["1,0", "2,0"]);

    expect(cells).toContain("0,0");
    expect(cells).toContain("4,0");
  });

  it("does not add corners belonging to another feature", () => {
    const cells = featureCellsIncludingCorners(tileCells, ["2,3", "3,3"]);

    expect(cells).not.toContain("0,4");
    expect(cells).toContain("4,4");
  });
});

describe("featureLabelPoint", () => {
  it("centers the label over all highlighted cells", () => {
    expect(
      featureLabelPoint(
        [
          { x: 10, y: 20 },
          { x: 22, y: 20 },
          { x: 22, y: 32 },
        ],
        12,
      ),
    ).toEqual({ x: 24, y: 30 });
  });

  it("does not return a label point for an empty feature", () => {
    expect(featureLabelPoint([], 12)).toBeNull();
  });
});

describe("sameFeatureCells", () => {
  it("matches the same feature regardless of cell order", () => {
    expect(
      sameFeatureCells(
        [
          { x: 10, y: 20 },
          { x: 22, y: 20 },
        ],
        [
          { x: 22, y: 20 },
          { x: 10, y: 20 },
        ],
      ),
    ).toBe(true);
  });

  it("does not match a different or moved feature", () => {
    expect(sameFeatureCells([{ x: 10, y: 20 }], [{ x: 11, y: 20 }])).toBe(
      false,
    );
  });
});
