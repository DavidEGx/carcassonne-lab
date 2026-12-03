import { gameShortcutsBlocked } from "./gameShortcuts";
import { useCallback, useEffect } from "react";
import { useGameUi } from "../state/GameContext";
import {
  DRAWING_COLORS,
  drawingColorName,
  nextDrawingColor,
  type DrawingTool,
} from "./drawingAnnotations";
import "./DrawingToolbar.css";
import { MOBILE_VIEWPORT_QUERY } from "../responsive";

const TOOLS: {
  tool: DrawingTool;
  label: string;
  hint: string;
  shortcut?: string;
}[] = [
  {
    tool: "select",
    label: "Select and move",
    hint: "Drag an existing drawing to move it",
    shortcut: "m",
  },
  {
    tool: "correction",
    label: "Correction",
    hint: "Drag a tile or meeple to its destination; drag any arrow point to reshape it",
    shortcut: "c",
  },
  {
    tool: "arrow",
    label: "Arrow",
    hint: "Drag to draw an arrow; drag any arrow point to reshape it",
    shortcut: "a",
  },
  {
    tool: "pen",
    label: "Freehand pen",
    hint: "Drag to draw freely",
    shortcut: "f",
  },
  {
    tool: "feature",
    label: "Highlight feature",
    hint: "Click a road, city, field, or monastery",
  },
  {
    tool: "marker",
    label: "Numbered marker",
    hint: "Click to add the next numbered marker",
  },
  {
    tool: "note",
    label: "Text note",
    hint: "Click where the note should appear",
    shortcut: "t",
  },
  {
    tool: "eraser",
    label: "Eraser",
    hint: "Click a drawing to remove it",
    shortcut: "Delete",
  },
];

function shortcutLabel(shortcut: string) {
  return shortcut === "Delete" ? "Del" : shortcut.toUpperCase();
}

function toolUsesDrawingColor(tool: DrawingTool) {
  return tool !== "select" && tool !== "eraser";
}

function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.matches("input, textarea, select") || target.isContentEditable)
  );
}

function ToolIcon({ tool }: { tool: DrawingTool }) {
  const common = {
    "aria-hidden": true,
    className: "drawing-tool-icon",
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
    viewBox: "0 0 24 24",
  };

  switch (tool) {
    case "select":
      return (
        <svg {...common}>
          <path d="M5 3.5 18.5 12l-6 1.4-3 6.1z" />
        </svg>
      );
    case "correction":
      return (
        <svg {...common}>
          <path d="m3 6 5 5m0-5-5 5M10 16h9m-3-3 3 3-3 3" />
        </svg>
      );
    case "arrow":
      return (
        <svg {...common}>
          <path d="M3 12h17m-6-6 6 6-6 6" />
        </svg>
      );
    case "pen":
      return (
        <svg {...common}>
          <path d="m4 17-.5 3.5L7 20l11.7-11.7-3-3zM14.7 6.3l3 3" />
        </svg>
      );
    case "feature":
      return (
        <svg {...common}>
          <circle cx="5" cy="12" r="2.3" />
          <circle cx="18" cy="6" r="2.3" />
          <circle cx="18" cy="18" r="2.3" />
          <path d="m7 11 8.8-4M7 13l8.8 4" />
        </svg>
      );
    case "marker":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M10.5 9.5 12.7 8v8M10.3 16h4.7" />
        </svg>
      );
    case "note":
      return (
        <svg {...common}>
          <path d="M5 3.5h14v17H5zM9 8h6M9 12h6M9 16h4" />
        </svg>
      );
    case "edge":
      return (
        <svg {...common}>
          <path d="M5 4h14v16H5zM7 18 17 6" strokeDasharray="2.4 2.4" />
        </svg>
      );
    case "spotlight":
      return (
        <svg {...common}>
          <path d="M4 5h16v14H4z" />
          <path d="M8 8.5h8v7H8z" fill="currentColor" opacity=".22" />
        </svg>
      );
    case "eraser":
      return (
        <svg {...common}>
          <path d="m5 14 8.5-9 5.5 5.5-8.5 9H7zM11 19.5h9" />
        </svg>
      );
  }
}

function DrawingToolbar({ isVisible }: { isVisible: boolean }) {
  const {
    activeDrawingTool,
    annotationColor,
    canRedoMarkup,
    canUndoMarkup,
    clearMarkup,
    drawingsVisible,
    redoMarkup,
    setActiveDrawingTool,
    setAnnotationColor,
    setDrawingsVisible,
    undoMarkup,
  } = useGameUi();

  const toggleDrawingsVisibility = useCallback(() => {
    setDrawingsVisible(!drawingsVisible);
    if (drawingsVisible) setActiveDrawingTool(null);
  }, [drawingsVisible, setActiveDrawingTool, setDrawingsVisible]);
  const selectedColorName = drawingColorName(
    annotationColor,
    activeDrawingTool === "feature",
  );
  const colorTooltip = `Drawing color: ${selectedColorName} (N: next color)`;

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !gameShortcutsBlocked(event.target, event.key)
      )
        setActiveDrawingTool(null);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [setActiveDrawingTool]);

  useEffect(() => {
    const mobileViewport = window.matchMedia(MOBILE_VIEWPORT_QUERY);
    const disableUnavailableTool = () => {
      if (!isVisible || mobileViewport.matches) setActiveDrawingTool(null);
    };

    disableUnavailableTool();
    mobileViewport.addEventListener("change", disableUnavailableTool);
    return () =>
      mobileViewport.removeEventListener("change", disableUnavailableTool);
  }, [isVisible, setActiveDrawingTool]);

  useEffect(() => {
    const handleHistoryShortcut = (event: KeyboardEvent) => {
      if (
        !isVisible ||
        !drawingsVisible ||
        (!event.ctrlKey && !event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        isTypingTarget(event.target)
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "z" && canUndoMarkup) {
        event.preventDefault();
        undoMarkup();
      } else if (key === "y" && canRedoMarkup) {
        event.preventDefault();
        redoMarkup();
      }
    };

    document.addEventListener("keydown", handleHistoryShortcut);
    return () => document.removeEventListener("keydown", handleHistoryShortcut);
  }, [
    canRedoMarkup,
    canUndoMarkup,
    drawingsVisible,
    isVisible,
    redoMarkup,
    undoMarkup,
  ]);

  useEffect(() => {
    const handleDrawingShortcut = (event: KeyboardEvent) => {
      if (
        !isVisible ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        isTypingTarget(event.target)
      ) {
        return;
      }

      const pressedKey =
        event.key === "Delete" ? "Delete" : event.key.toLowerCase();
      if (pressedKey === "h") {
        event.preventDefault();
        toggleDrawingsVisibility();
        return;
      }
      if (!drawingsVisible) return;
      if (pressedKey === "n") {
        event.preventDefault();
        setAnnotationColor(nextDrawingColor(annotationColor));
        return;
      }

      const selectedTool = TOOLS.find(
        ({ shortcut }) => shortcut === pressedKey,
      )?.tool;
      if (!selectedTool) return;

      event.preventDefault();
      setActiveDrawingTool(
        activeDrawingTool === selectedTool ? null : selectedTool,
      );
    };

    document.addEventListener("keydown", handleDrawingShortcut);
    return () => document.removeEventListener("keydown", handleDrawingShortcut);
  }, [
    activeDrawingTool,
    annotationColor,
    drawingsVisible,
    isVisible,
    setActiveDrawingTool,
    setAnnotationColor,
    toggleDrawingsVisibility,
  ]);

  return (
    <section
      aria-hidden={!isVisible}
      aria-labelledby="drawing-tools-label"
      className={`drawing-toolbar${isVisible ? "" : " is-hidden"}`}
    >
      <h2 className="markup-section-label" id="drawing-tools-label">
        Drawing tools
      </h2>
      <div
        aria-keyshortcuts="N"
        aria-label="Drawing color. Press N for the next color"
        className="drawing-colors"
        title={colorTooltip}
      >
        {DRAWING_COLORS.map((color) => {
          const colorName = drawingColorName(
            color,
            activeDrawingTool === "feature",
          );
          return (
            <button
              aria-label={`Use ${colorName} for drawings`}
              aria-pressed={annotationColor === color}
              className="drawing-color"
              disabled={!drawingsVisible}
              key={color}
              onClick={() => setAnnotationColor(color)}
              style={{ backgroundColor: color }}
              title={`Drawing color: ${colorName} (N: next color)`}
              type="button"
            />
          );
        })}
      </div>
      <div className="drawing-tool-grid">
        {TOOLS.map(({ tool, label, hint, shortcut }) => {
          const usesDrawingColor = toolUsesDrawingColor(tool);

          return (
            <button
              aria-keyshortcuts={shortcut}
              aria-label={`${label}. ${hint}`}
              aria-pressed={activeDrawingTool === tool}
              className={`drawing-tool-button${usesDrawingColor ? " uses-drawing-color" : ""}`}
              disabled={!drawingsVisible}
              key={tool}
              onClick={() =>
                setActiveDrawingTool(activeDrawingTool === tool ? null : tool)
              }
              style={
                usesDrawingColor
                  ? ({
                      "--drawing-tool-accent": annotationColor,
                    } as React.CSSProperties)
                  : undefined
              }
              title={`${label}: ${hint}${shortcut ? ` (${shortcutLabel(shortcut)})` : ""}`}
              type="button"
            >
              <ToolIcon tool={tool} />
            </button>
          );
        })}
      </div>

      <div className="drawing-history-actions">
        <button
          aria-keyshortcuts="Control+Z Meta+Z"
          aria-label="Undo markup"
          disabled={!drawingsVisible || !canUndoMarkup}
          onClick={undoMarkup}
          title="Undo markup (Ctrl+Z)"
          type="button"
        >
          <span className="drawing-action-icon" aria-hidden="true">
            ↶
          </span>
        </button>
        <button
          aria-keyshortcuts="Control+Y Meta+Y"
          aria-label="Redo markup"
          disabled={!drawingsVisible || !canRedoMarkup}
          onClick={redoMarkup}
          title="Redo markup (Ctrl+Y)"
          type="button"
        >
          <span className="drawing-action-icon" aria-hidden="true">
            ↷
          </span>
        </button>
        <button
          aria-keyshortcuts="H"
          aria-label={drawingsVisible ? "Hide drawings" : "Show drawings"}
          aria-pressed={drawingsVisible}
          onClick={toggleDrawingsVisibility}
          title={`${drawingsVisible ? "Hide drawings" : "Show drawings"} (H)`}
          type="button"
        >
          <span className="drawing-action-icon" aria-hidden="true">
            {drawingsVisible ? "◉" : "○"}
          </span>
        </button>
        <button
          aria-label="Clear all markup"
          disabled={!drawingsVisible}
          onClick={clearMarkup}
          title="Clear all markup"
          type="button"
        >
          <span className="drawing-action-icon" aria-hidden="true">
            ×
          </span>
        </button>
      </div>
    </section>
  );
}

export default DrawingToolbar;
