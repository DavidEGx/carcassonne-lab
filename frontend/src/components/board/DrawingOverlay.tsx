import { useRef, useState } from "react";
import { useGameDocument, useGameUi } from "../../state/GameContext";
import {
  annotationDistance,
  arrowBendPoint,
  arrowBezierControl,
  createDrawingId,
  featureLabelPoint,
  pointsToPath,
  sameFeatureCells,
  translateAnnotation,
  type ArrowAnnotation,
  type BoardPoint,
  type CorrectionAnnotation,
  type DrawingAnnotation,
} from "../drawingAnnotations";
import {
  featureHighlightStyle,
  featureHighlightAtPoint,
  resolveFeatureHighlight,
  resolveVisibleAnnotations,
} from "../featureHighlight";
import {
  BASE_BOARD_SIZE,
  BOARD_ORIGIN,
  drawingSurfaceBounds,
  TILE_SIZE,
} from "./boardLayout";
import "./DrawingOverlay.css";

const FEATURE_CELL_SIZE = TILE_SIZE / 5;

type Interaction =
  | {
      mode: "draw";
      start: BoardPoint;
      subject: "tile" | "meeple";
    }
  | {
      mode: "move";
      start: BoardPoint;
      original: DrawingAnnotation;
    }
  | {
      mode: "reshape-arrow";
      original: ArrowAnnotation | CorrectionAnnotation;
      controlPoint: "from" | "bend" | "to";
    };

function boardPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): BoardPoint | null {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;

  const point = svg.createSVGPoint();
  point.x = clientX;
  point.y = clientY;
  const transformed = point.matrixTransform(matrix.inverse());
  return { x: transformed.x, y: transformed.y };
}

function correctionSubject(clientX: number, clientY: number) {
  return document
    .elementsFromPoint(clientX, clientY)
    .some((element) => element.matches(".meeple:not(.meeple-spot)"))
    ? "meeple"
    : "tile";
}

function edgeAtPoint(point: BoardPoint) {
  const tileCol = Math.floor((point.x - BOARD_ORIGIN) / TILE_SIZE);
  const tileRow = Math.floor((point.y - BOARD_ORIGIN) / TILE_SIZE);
  const left = BOARD_ORIGIN + tileCol * TILE_SIZE;
  const top = BOARD_ORIGIN + tileRow * TILE_SIZE;
  const localX = point.x - left;
  const localY = point.y - top;
  const distances = [localY, TILE_SIZE - localX, TILE_SIZE - localY, localX];
  const edge = distances.indexOf(Math.min(...distances));

  if (edge === 0 || edge === 2) {
    const y = edge === 0 ? top : top + TILE_SIZE;
    return {
      from: { x: left + 15, y },
      to: { x: left + TILE_SIZE - 15, y },
    };
  }

  const x = edge === 3 ? left : left + TILE_SIZE;
  return {
    from: { x, y: top + 15 },
    to: { x, y: top + TILE_SIZE - 15 },
  };
}

function arrowHead(from: BoardPoint, to: BoardPoint) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const size = 13;
  const spread = Math.PI / 6;
  const first = {
    x: to.x - size * Math.cos(angle - spread),
    y: to.y - size * Math.sin(angle - spread),
  };
  const second = {
    x: to.x - size * Math.cos(angle + spread),
    y: to.y - size * Math.sin(angle + spread),
  };
  return `M ${first.x} ${first.y} L ${to.x} ${to.y} L ${second.x} ${second.y}`;
}

function quadraticArrowPath(
  from: BoardPoint,
  control: BoardPoint,
  to: BoardPoint,
) {
  return `M ${from.x} ${from.y} Q ${control.x} ${control.y} ${to.x} ${to.y}`;
}

function ArrowControlHandle({
  color,
  controlPoint,
  point,
}: {
  color: string;
  controlPoint: "from" | "bend" | "to";
  point: BoardPoint;
}) {
  return (
    <>
      <circle
        className="annotation-arrow-control-hit-area"
        cx={point.x}
        cy={point.y}
        data-arrow-control={controlPoint}
        r="10"
      />
      <circle
        className="annotation-arrow-control-handle"
        cx={point.x}
        cy={point.y}
        data-arrow-control={controlPoint}
        r="4"
        style={{ stroke: color }}
      />
    </>
  );
}

function ArrowControlHandles({
  annotation,
}: {
  annotation: ArrowAnnotation | CorrectionAnnotation;
}) {
  return (
    <>
      <ArrowControlHandle
        color={annotation.color}
        controlPoint="from"
        point={annotation.from}
      />
      <ArrowControlHandle
        color={annotation.color}
        controlPoint="bend"
        point={arrowBendPoint(annotation)}
      />
      <ArrowControlHandle
        color={annotation.color}
        controlPoint="to"
        point={annotation.to}
      />
    </>
  );
}

function featureCellsPath(cells: BoardPoint[]) {
  return cells
    .map(
      ({ x, y }) =>
        `M ${x} ${y} h ${FEATURE_CELL_SIZE} v ${FEATURE_CELL_SIZE} h ${-FEATURE_CELL_SIZE} Z`,
    )
    .join(" ");
}

function featureBorderPath(cells: BoardPoint[]) {
  const cellKeys = new Set(cells.map(({ x, y }) => `${x},${y}`));
  const segments: string[] = [];

  for (const { x, y } of cells) {
    if (!cellKeys.has(`${x},${y - FEATURE_CELL_SIZE}`)) {
      segments.push(`M ${x} ${y} H ${x + FEATURE_CELL_SIZE}`);
    }
    if (!cellKeys.has(`${x + FEATURE_CELL_SIZE},${y}`)) {
      segments.push(
        `M ${x + FEATURE_CELL_SIZE} ${y} V ${y + FEATURE_CELL_SIZE}`,
      );
    }
    if (!cellKeys.has(`${x},${y + FEATURE_CELL_SIZE}`)) {
      segments.push(
        `M ${x + FEATURE_CELL_SIZE} ${y + FEATURE_CELL_SIZE} H ${x}`,
      );
    }
    if (!cellKeys.has(`${x - FEATURE_CELL_SIZE},${y}`)) {
      segments.push(`M ${x} ${y + FEATURE_CELL_SIZE} V ${y}`);
    }
  }

  return segments.join(" ");
}

function AnnotationShape({
  annotation,
  isSelected,
  showArrowControls,
}: {
  annotation: DrawingAnnotation;
  isSelected: boolean;
  showArrowControls: boolean;
}) {
  const className = `drawing-annotation drawing-annotation--${annotation.type}${isSelected ? " is-selected" : ""}`;

  if (annotation.type === "pen") {
    return (
      <g className={className} data-annotation-id={annotation.id}>
        <path
          className="annotation-hit-line"
          d={pointsToPath(annotation.points)}
        />
        <path
          className="annotation-pen-line"
          d={pointsToPath(annotation.points)}
          style={{ stroke: annotation.color }}
        />
      </g>
    );
  }

  if (annotation.type === "arrow") {
    const control = arrowBezierControl(annotation);
    const path = quadraticArrowPath(annotation.from, control, annotation.to);
    return (
      <g className={className} data-annotation-id={annotation.id}>
        <path className="annotation-hit-line" d={path} />
        <path
          className="annotation-arrow-line"
          d={path}
          style={{ stroke: annotation.color }}
        />
        <path
          className="annotation-arrow-head"
          d={arrowHead(control, annotation.to)}
          style={{ stroke: annotation.color }}
        />
        {showArrowControls && <ArrowControlHandles annotation={annotation} />}
      </g>
    );
  }

  if (annotation.type === "correction") {
    const sourceSize = annotation.subject === "meeple" ? 11 : 22;
    const targetSize = annotation.subject === "meeple" ? 11 : 26;
    const control = arrowBezierControl(annotation);
    const path = quadraticArrowPath(annotation.from, control, annotation.to);
    return (
      <g className={className} data-annotation-id={annotation.id}>
        <path className="annotation-hit-line" d={path} />
        <path
          className="annotation-correction-arrow"
          d={path}
          style={{ stroke: annotation.color }}
        />
        <path
          className="annotation-correction-arrow"
          d={arrowHead(control, annotation.to)}
          style={{ stroke: annotation.color }}
        />
        <path
          className="annotation-correction-source"
          d={`M ${annotation.from.x - sourceSize} ${annotation.from.y - sourceSize} L ${annotation.from.x + sourceSize} ${annotation.from.y + sourceSize} M ${annotation.from.x + sourceSize} ${annotation.from.y - sourceSize} L ${annotation.from.x - sourceSize} ${annotation.from.y + sourceSize}`}
        />
        {annotation.subject === "tile" ? (
          <rect
            className="annotation-correction-target"
            height={targetSize * 2}
            rx="8"
            width={targetSize * 2}
            x={annotation.to.x - targetSize}
            y={annotation.to.y - targetSize}
          />
        ) : (
          <g className="annotation-correction-target">
            <circle cx={annotation.to.x} cy={annotation.to.y - 6} r="6" />
            <path
              d={`M ${annotation.to.x - 9} ${annotation.to.y + 13} Q ${annotation.to.x} ${annotation.to.y - 1} ${annotation.to.x + 9} ${annotation.to.y + 13}`}
            />
          </g>
        )}
        {showArrowControls && <ArrowControlHandles annotation={annotation} />}
      </g>
    );
  }

  if (annotation.type === "feature") {
    const path = featureCellsPath(annotation.cells);
    const labelPoint = featureLabelPoint(annotation.cells, FEATURE_CELL_SIZE);
    const labelWidth = Math.max(24, String(annotation.score).length * 9 + 12);
    const isField = annotation.featureKind === "field";
    const isRoad = annotation.featureKind === "road";
    const highlightStyle = featureHighlightStyle(annotation);
    const patternId =
      highlightStyle.stripeColors.length > 0
        ? `drawing-feature-pattern-${annotation.id}`
        : null;
    const hasStripes = patternId !== null;
    const stripeWidth = 20 / Math.max(1, highlightStyle.stripeColors.length);
    return (
      <g
        className={`${className}${isField ? " is-field" : ""}${hasStripes ? " has-stripes" : ""}`}
        data-annotation-id={annotation.id}
      >
        {patternId && (
          <defs>
            <pattern
              height="20"
              id={patternId}
              patternTransform="rotate(45)"
              patternUnits="userSpaceOnUse"
              width="20"
            >
              {highlightStyle.stripeColors.map((color, index) => (
                <rect
                  height="20"
                  key={`${color}-${index}`}
                  style={{ fill: color }}
                  width={stripeWidth}
                  x={index * stripeWidth}
                />
              ))}
            </pattern>
          </defs>
        )}
        <path
          className="annotation-feature-halo"
          d={path}
          style={{ fill: highlightStyle.color }}
        />
        {/* The pattern replaces the solid body. Stacking both made tied
            highlights substantially more opaque than single-color ones. */}
        <path
          className="annotation-feature-body"
          d={path}
          style={{ fill: hasStripes ? "transparent" : highlightStyle.color }}
        />
        {patternId && (
          <path
            className="annotation-feature-pattern"
            d={path}
            style={{ fill: `url(#${patternId})` }}
          />
        )}
        {isRoad && (
          <path
            className="annotation-feature-road-border"
            d={featureBorderPath(annotation.cells)}
          />
        )}
        {labelPoint && (
          <g className="annotation-feature-score">
            <rect
              height="24"
              rx="12"
              style={{ stroke: highlightStyle.color }}
              width={labelWidth}
              x={labelPoint.x - labelWidth / 2}
              y={labelPoint.y - 12}
            />
            <text x={labelPoint.x} y={labelPoint.y}>
              {annotation.score}
            </text>
          </g>
        )}
      </g>
    );
  }

  if (annotation.type === "marker") {
    return (
      <g className={className} data-annotation-id={annotation.id}>
        <circle
          className="annotation-marker-circle"
          cx={annotation.point.x}
          cy={annotation.point.y}
          r="15"
          style={{ fill: annotation.color }}
        />
        <text
          className="annotation-marker-number"
          x={annotation.point.x}
          y={annotation.point.y}
        >
          {annotation.number}
        </text>
      </g>
    );
  }

  if (annotation.type === "note") {
    const width = Math.min(190, Math.max(72, annotation.text.length * 7 + 18));
    return (
      <g className={className} data-annotation-id={annotation.id}>
        <rect
          className="annotation-note-bg"
          height="30"
          rx="6"
          style={{ stroke: annotation.color }}
          width={width}
          x={annotation.point.x}
          y={annotation.point.y - 23}
        />
        <text
          className="annotation-note-text"
          x={annotation.point.x + 9}
          y={annotation.point.y - 4}
        >
          {annotation.text}
        </text>
      </g>
    );
  }

  if (annotation.type === "edge") {
    return (
      <g className={className} data-annotation-id={annotation.id}>
        <path
          className="annotation-edge-line"
          d={`M ${annotation.from.x} ${annotation.from.y} L ${annotation.to.x} ${annotation.to.y}`}
          style={{ stroke: annotation.color }}
        />
        <path
          className="annotation-edge-line-secondary"
          d={`M ${annotation.from.x + 3} ${annotation.from.y + 3} L ${annotation.to.x + 3} ${annotation.to.y + 3}`}
          style={{ stroke: annotation.color }}
        />
      </g>
    );
  }

  const x = Math.min(annotation.from.x, annotation.to.x);
  const y = Math.min(annotation.from.y, annotation.to.y);
  const width = Math.abs(annotation.to.x - annotation.from.x);
  const height = Math.abs(annotation.to.y - annotation.from.y);
  return (
    <g className={className} data-annotation-id={annotation.id}>
      <path
        className="annotation-spotlight-shade"
        d={`M 0 0 H ${BASE_BOARD_SIZE} V ${BASE_BOARD_SIZE} H 0 Z M ${x} ${y} H ${x + width} V ${y + height} H ${x} Z`}
        fillRule="evenodd"
      />
      <rect
        className="annotation-spotlight-frame"
        height={height}
        rx="12"
        style={{ stroke: annotation.color }}
        width={width}
        x={x}
        y={y}
      />
    </g>
  );
}

function DrawingOverlay() {
  const { game } = useGameDocument();
  const {
    activeDrawingTool,
    addAnnotation,
    annotationColor,
    annotations,
    deleteAnnotations,
    drawingsVisible,
    updateAnnotation,
  } = useGameUi();
  const svgRef = useRef<SVGSVGElement>(null);
  const interactionRef = useRef<Interaction | null>(null);
  const [preview, setPreview] = useState<DrawingAnnotation | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const overlayIsActive = drawingsVisible && activeDrawingTool !== null;
  const surfaceBounds = drawingSurfaceBounds([
    ...game.board.movements,
    ...game.board.placeholders,
  ]);

  const matchingFeatureHighlightIds = (cells: BoardPoint[]) =>
    annotations
      .filter((annotation) => {
        if (annotation.type !== "feature") return false;
        const current = resolveFeatureHighlight(game, annotation);
        return current !== null && sameFeatureCells(current.cells, cells);
      })
      .map((annotation) => annotation.id);

  const finishInteraction = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (preview) {
      const shouldCommit =
        preview.type === "pen"
          ? preview.points.length > 1
          : preview.type === "arrow" ||
              preview.type === "correction" ||
              preview.type === "spotlight"
            ? annotationDistance(preview.from, preview.to) > 6
            : true;
      if (shouldCommit) {
        if (
          interactionRef.current?.mode === "move" ||
          interactionRef.current?.mode === "reshape-arrow"
        ) {
          updateAnnotation(preview);
        } else {
          addAnnotation(preview);
        }
      }
    }
    interactionRef.current = null;
    setPreview(null);
  };

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!overlayIsActive || !svgRef.current || !activeDrawingTool) return;
    const point = boardPoint(svgRef.current, event.clientX, event.clientY);
    if (!point) return;

    event.preventDefault();
    event.stopPropagation();
    const annotationElement = (event.target as Element).closest(
      "[data-annotation-id]",
    );
    const annotationId = annotationElement?.getAttribute("data-annotation-id");
    const hitAnnotation = annotations.find(({ id }) => id === annotationId);
    const arrowControlElement = (event.target as Element).closest(
      "[data-arrow-control]",
    );
    const arrowControl =
      arrowControlElement?.getAttribute("data-arrow-control");

    if (
      (hitAnnotation?.type === "arrow" ||
        hitAnnotation?.type === "correction") &&
      (arrowControl === "from" ||
        arrowControl === "bend" ||
        arrowControl === "to") &&
      (activeDrawingTool === "select" ||
        activeDrawingTool === hitAnnotation.type)
    ) {
      setSelectedId(hitAnnotation.id);
      interactionRef.current = {
        mode: "reshape-arrow",
        original: hitAnnotation,
        controlPoint: arrowControl,
      };
      setPreview(hitAnnotation);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (activeDrawingTool === "eraser") {
      if (hitAnnotation?.type === "feature") {
        const current = resolveFeatureHighlight(game, hitAnnotation);
        deleteAnnotations(
          current
            ? matchingFeatureHighlightIds(current.cells)
            : [hitAnnotation.id],
        );
      } else if (hitAnnotation) {
        deleteAnnotations([hitAnnotation.id]);
      }
      return;
    }

    if (activeDrawingTool === "select") {
      setSelectedId(hitAnnotation?.id ?? null);
      if (!hitAnnotation) return;
      interactionRef.current = {
        mode: "move",
        start: point,
        original: hitAnnotation,
      };
      setPreview(hitAnnotation);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (activeDrawingTool === "feature") {
      const featureData = featureHighlightAtPoint(game, point);
      if (featureData && featureData.cells.length > 0) {
        const existingHighlightIds = matchingFeatureHighlightIds(
          featureData.cells,
        );
        if (existingHighlightIds.length > 0) {
          deleteAnnotations(existingHighlightIds);
        } else {
          addAnnotation({
            id: createDrawingId(),
            type: "feature",
            color: annotationColor,
            ...featureData,
          });
        }
      }
      return;
    }

    if (activeDrawingTool === "marker") {
      const nextNumber =
        Math.max(
          0,
          ...annotations
            .filter((annotation) => annotation.type === "marker")
            .map((annotation) => annotation.number),
        ) + 1;
      addAnnotation({
        id: createDrawingId(),
        type: "marker",
        color: annotationColor,
        point,
        number: nextNumber,
      });
      return;
    }

    if (activeDrawingTool === "note") {
      const text = window.prompt("Note text:")?.trim();
      if (text) {
        addAnnotation({
          id: createDrawingId(),
          type: "note",
          color: annotationColor,
          point,
          text: text.slice(0, 80),
        });
      }
      return;
    }

    if (activeDrawingTool === "edge") {
      const edge = edgeAtPoint(point);
      addAnnotation({
        id: createDrawingId(),
        type: "edge",
        color: annotationColor,
        ...edge,
      });
      return;
    }

    const subject = correctionSubject(event.clientX, event.clientY);
    interactionRef.current = { mode: "draw", start: point, subject };
    event.currentTarget.setPointerCapture(event.pointerId);

    if (activeDrawingTool === "pen") {
      setPreview({
        id: createDrawingId(),
        type: "pen",
        color: annotationColor,
        points: [point],
      });
    } else if (activeDrawingTool === "arrow") {
      setPreview({
        id: createDrawingId(),
        type: "arrow",
        color: annotationColor,
        from: point,
        to: point,
      });
    } else if (activeDrawingTool === "correction") {
      setPreview({
        id: createDrawingId(),
        type: "correction",
        color: annotationColor,
        from: point,
        to: point,
        subject,
      });
    } else if (activeDrawingTool === "spotlight") {
      setPreview({
        id: createDrawingId(),
        type: "spotlight",
        color: annotationColor,
        from: point,
        to: point,
      });
    }
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const interaction = interactionRef.current;
    if (!interaction || !svgRef.current || !preview) return;
    const point = boardPoint(svgRef.current, event.clientX, event.clientY);
    if (!point) return;

    event.preventDefault();
    if (interaction.mode === "reshape-arrow") {
      if (interaction.controlPoint === "from") {
        setPreview({ ...interaction.original, from: point });
      } else if (interaction.controlPoint === "to") {
        setPreview({ ...interaction.original, to: point });
      } else {
        setPreview({ ...interaction.original, bend: point });
      }
      return;
    }
    if (interaction.mode === "move") {
      setPreview(
        translateAnnotation(
          interaction.original,
          point.x - interaction.start.x,
          point.y - interaction.start.y,
        ),
      );
      return;
    }

    if (preview.type === "pen") {
      const lastPoint = preview.points[preview.points.length - 1];
      if (!lastPoint || annotationDistance(lastPoint, point) > 2) {
        setPreview({ ...preview, points: [...preview.points, point] });
      }
    } else if (
      preview.type === "arrow" ||
      preview.type === "correction" ||
      preview.type === "spotlight"
    ) {
      setPreview({ ...preview, to: point });
    }
  };

  const visibleAnnotations = preview
    ? annotations.filter(({ id }) => id !== preview.id)
    : annotations;
  const annotationsToResolve = [
    ...visibleAnnotations,
    ...(preview ? [preview] : []),
  ].sort((first, second) => {
    if (first.type === second.type) return 0;
    if (first.type === "spotlight") return -1;
    if (second.type === "spotlight") return 1;
    return 0;
  });
  const annotationsToRender = resolveVisibleAnnotations(
    game,
    annotationsToResolve,
  );

  return (
    <svg
      aria-label="Board drawings"
      className={`drawing-overlay panzoom-exclude${overlayIsActive ? ` is-active tool-${activeDrawingTool}` : ""}${drawingsVisible ? "" : " drawings-hidden"}`}
      onClick={(event) => {
        if (!overlayIsActive) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onContextMenu={(event) => {
        if (!overlayIsActive) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerCancel={finishInteraction}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishInteraction}
      ref={svgRef}
      style={{
        height: surfaceBounds.height,
        left: surfaceBounds.x,
        top: surfaceBounds.y,
        width: surfaceBounds.width,
      }}
      viewBox={`${surfaceBounds.x} ${surfaceBounds.y} ${surfaceBounds.width} ${surfaceBounds.height}`}
    >
      <defs>
        <filter
          id="drawing-feature-halo"
          height="340%"
          width="340%"
          x="-120%"
          y="-120%"
        >
          <feMorphology operator="dilate" radius="7" />
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        <filter
          id="drawing-feature-body"
          height="300%"
          width="300%"
          x="-100%"
          y="-100%"
        >
          <feMorphology operator="dilate" radius="3" />
          <feGaussianBlur stdDeviation="1.8" />
        </filter>
        <filter
          id="drawing-field-halo"
          height="460%"
          width="460%"
          x="-180%"
          y="-180%"
        >
          <feMorphology operator="dilate" radius="9" />
          <feGaussianBlur stdDeviation="5.5" />
        </filter>
        <filter
          id="drawing-field-body"
          height="380%"
          width="380%"
          x="-140%"
          y="-140%"
        >
          <feMorphology operator="dilate" radius="4.5" />
          <feGaussianBlur stdDeviation="2.8" />
        </filter>
        <filter
          id="drawing-field-pattern"
          height="340%"
          width="340%"
          x="-120%"
          y="-120%"
        >
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
      </defs>
      {drawingsVisible && (
        <>
          {annotationsToRender.map((annotation) => (
            <AnnotationShape
              annotation={annotation}
              isSelected={
                annotation.id === preview?.id || selectedId === annotation.id
              }
              showArrowControls={
                (annotation.type === "arrow" &&
                  activeDrawingTool === "arrow") ||
                (annotation.type === "correction" &&
                  activeDrawingTool === "correction") ||
                (activeDrawingTool === "select" &&
                  (annotation.id === preview?.id ||
                    selectedId === annotation.id) &&
                  (annotation.type === "arrow" ||
                    annotation.type === "correction"))
              }
              key={annotation.id}
            />
          ))}
        </>
      )}
    </svg>
  );
}

export default DrawingOverlay;
