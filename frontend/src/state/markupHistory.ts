import type { PersistedDrawingState } from "./drawingPersistence";

const HISTORY_LIMIT = 60;

export type MarkupHistory = {
  past: PersistedDrawingState[];
  present: PersistedDrawingState;
  future: PersistedDrawingState[];
};

export function createMarkupHistory(
  present: PersistedDrawingState,
): MarkupHistory {
  return { past: [], present, future: [] };
}

export function commitMarkup(
  history: MarkupHistory,
  update: (current: PersistedDrawingState) => PersistedDrawingState,
): MarkupHistory {
  const next = update(history.present);
  if (next === history.present) return history;

  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
  };
}

export function undoMarkup(history: MarkupHistory): MarkupHistory {
  const previous = history.past[history.past.length - 1];
  if (!previous) return history;

  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoMarkup(history: MarkupHistory): MarkupHistory {
  const next = history.future[0];
  if (!next) return history;

  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}
