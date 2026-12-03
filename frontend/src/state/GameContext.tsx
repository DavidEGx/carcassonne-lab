import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useParams, useSearchParams } from "react-router";
import Game from "../model/Game";
import PlaceHolder from "../model/PlaceHolder";
import SelectedTile from "../model/Tile/SelectedTile";
import { parseGamePath, parseGamePosition } from "../model/GameCodec";
import { decodeMoveRatings, encodeMoveRatings } from "../model/MoveRatingCodec";
import { GameDocument } from "../model/GameDocument";
import { GameReplay, replayGame } from "../model/GameReplay";
import {
  reviewScoreHistory,
  type ReviewScoreHistory,
} from "../model/reviewScoreHistory";
import { GAME_STATE } from "../model/constants";
import {
  commonMovePlacementPrefixLength,
  type MoveRating,
} from "../components/moveRatings";
import type {
  DrawingAnnotation,
  DrawingTool,
} from "../components/drawingAnnotations";
import {
  drawingStorageKey,
  loadDrawingState,
  saveDrawingState,
} from "./drawingPersistence";
import {
  commitMarkup,
  createMarkupHistory,
  redoMarkup,
  undoMarkup,
} from "./markupHistory";
import { updatePlayerSearchParams } from "./playerCustomization";

export type GameDocumentContextType = {
  document: GameDocument;
  game: Game;
  replay: GameReplay;
  lastPositionScores: number[];
  scoreHistory: ReviewScoreHistory;
  updatePlayer: (
    index: number,
    player: { name: string; color: string },
  ) => void;
};

export type GameUiContextType = {
  isEditingPlacement: boolean;
  setIsEditingPlacement: (isEditing: boolean) => void;
  selectedTile: SelectedTile | null;
  setSelectedTile: (tile: SelectedTile | null) => void;
  hoveredPlaceholder: PlaceHolder | null;
  setHoveredPlaceholder: (placeholder: PlaceHolder | null) => void;
  moveRatings: Partial<Record<number, MoveRating>>;
  setMoveRating: (moveIndex: number, rating: MoveRating | null) => void;
  activeDrawingTool: DrawingTool | null;
  setActiveDrawingTool: (tool: DrawingTool | null) => void;
  annotationColor: string;
  setAnnotationColor: (color: string) => void;
  annotations: DrawingAnnotation[];
  addAnnotation: (annotation: DrawingAnnotation) => void;
  updateAnnotation: (annotation: DrawingAnnotation) => void;
  deleteAnnotations: (annotationIds: readonly string[]) => void;
  canUndoMarkup: boolean;
  canRedoMarkup: boolean;
  undoMarkup: () => void;
  redoMarkup: () => void;
  clearMarkup: () => void;
  drawingsVisible: boolean;
  setDrawingsVisible: (visible: boolean) => void;
};

const defaultGameUiContext: GameUiContextType = {
  isEditingPlacement: false,
  setIsEditingPlacement: () => {},
  selectedTile: null,
  setSelectedTile: () => {},
  hoveredPlaceholder: null,
  setHoveredPlaceholder: () => {},
  moveRatings: {},
  setMoveRating: () => {},
  activeDrawingTool: null,
  setActiveDrawingTool: () => {},
  annotationColor: "#d5423d",
  setAnnotationColor: () => {},
  annotations: [],
  addAnnotation: () => {},
  updateAnnotation: () => {},
  deleteAnnotations: () => {},
  canUndoMarkup: false,
  canRedoMarkup: false,
  undoMarkup: () => {},
  redoMarkup: () => {},
  clearMarkup: () => {},
  drawingsVisible: true,
  setDrawingsVisible: () => {},
};

const GameDocumentContext = createContext<GameDocumentContextType | null>(null);
const GameUiContext = createContext<GameUiContextType>(defaultGameUiContext);

export function useGameDocument() {
  const context = useContext(GameDocumentContext);
  if (!context) {
    throw new Error("useGameDocument must be used within GameProvider");
  }
  return context;
}

export function useGameUi() {
  return useContext(GameUiContext);
}

function useAutoSelectNextTile({
  game,
  setSelectedTile,
}: {
  game: Game;
  setSelectedTile: (tile: SelectedTile | null) => void;
}) {
  const nextTile = game.stack.tiles[0];

  useEffect(() => {
    if (game.state !== GAME_STATE.EXPECTING_TILE) return;

    if (!nextTile) {
      setSelectedTile(null);
      return;
    }

    setSelectedTile(
      new SelectedTile({
        tile: nextTile,
        row: null,
        col: null,
        rotation: null,
      }),
    );
    // A manual fork can rebuild the game while leaving the same tile on top.
    // Depending on `game` ensures that tile is selected in the rebuilt game.
  }, [game, game.state, nextTile, setSelectedTile]);
}

function GameUiProvider({
  children,
  drawingKey,
  game,
  movements,
  shouldLoadDrawingState,
}: {
  children: React.ReactNode;
  drawingKey: string;
  game: Game;
  movements: GameDocument["movements"];
  shouldLoadDrawingState: boolean;
}) {
  const [ratingParams, setRatingParams] = useSearchParams();
  const ratingsParam = ratingParams.get("r");
  const lastRatingsParam = useRef(ratingsParam);
  const [initialDrawingState] = useState(() => {
    const stored = loadDrawingState(drawingKey);
    return ratingsParam === null
      ? stored
      : {
          ...stored,
          moveRatings: decodeMoveRatings(ratingsParam, movements.length),
        };
  });
  const [isEditingPlacement, setIsEditingPlacement] = useState(false);
  const [selectedTile, setSelectedTile] = useState<SelectedTile | null>(null);
  const [hoveredPlaceholder, setHoveredPlaceholder] =
    useState<PlaceHolder | null>(null);
  const [activeDrawingTool, setActiveDrawingTool] =
    useState<DrawingTool | null>(null);
  const [annotationColor, setAnnotationColor] = useState("#d5423d");
  const [drawingsVisible, setDrawingsVisible] = useState(true);
  const [markupHistory, setMarkupHistory] = useState(() =>
    createMarkupHistory(initialDrawingState),
  );
  const [drawingPersistenceFailed, setDrawingPersistenceFailed] =
    useState(false);
  const [loadedDrawingKey, setLoadedDrawingKey] = useState(drawingKey);
  const previousMovementsRef = useRef(movements);

  const commitMarkupChange = useCallback(
    (update: (current: DrawingAnnotation[]) => DrawingAnnotation[]) => {
      setMarkupHistory((history) =>
        commitMarkup(history, (current) => {
          const annotations = update(current.annotations);
          return annotations === current.annotations
            ? current
            : { ...current, annotations };
        }),
      );
    },
    [],
  );

  const addAnnotation = useCallback(
    (annotation: DrawingAnnotation) => {
      commitMarkupChange((current) => [...current, annotation]);
    },
    [commitMarkupChange],
  );

  const updateAnnotation = useCallback(
    (annotation: DrawingAnnotation) => {
      commitMarkupChange((current) => {
        const existing = current.find((item) => item.id === annotation.id);
        if (!existing || existing === annotation) return current;
        return current.map((item) =>
          item.id === annotation.id ? annotation : item,
        );
      });
    },
    [commitMarkupChange],
  );

  const deleteAnnotations = useCallback(
    (annotationIds: readonly string[]) => {
      const ids = new Set(annotationIds);
      commitMarkupChange((current) => {
        const next = current.filter((annotation) => !ids.has(annotation.id));
        return next.length === current.length ? current : next;
      });
    },
    [commitMarkupChange],
  );

  const handleUndoMarkup = useCallback(() => {
    setMarkupHistory(undoMarkup);
  }, []);

  const handleRedoMarkup = useCallback(() => {
    setMarkupHistory(redoMarkup);
  }, []);

  const clearMarkup = useCallback(() => {
    setMarkupHistory((history) =>
      commitMarkup(history, (current) =>
        current.annotations.length === 0 &&
        Object.keys(current.moveRatings).length === 0
          ? current
          : { annotations: [], moveRatings: {} },
      ),
    );
  }, []);

  const setMoveRating = useCallback(
    (moveIndex: number, rating: MoveRating | null) => {
      setMarkupHistory((history) =>
        commitMarkup(history, (current) => {
          if ((current.moveRatings[moveIndex] ?? null) === rating) {
            return current;
          }

          const moveRatings = { ...current.moveRatings };
          if (rating === null) {
            delete moveRatings[moveIndex];
          } else {
            moveRatings[moveIndex] = rating;
          }

          return { ...current, moveRatings };
        }),
      );
    },
    [],
  );

  const { annotations, moveRatings } = markupHistory.present;
  const isLoadingStoredDrawingState =
    loadedDrawingKey !== drawingKey && shouldLoadDrawingState;

  useAutoSelectNextTile({ game, setSelectedTile });

  useEffect(() => {
    if (loadedDrawingKey === drawingKey) return;
    if (shouldLoadDrawingState) {
      const stored = loadDrawingState(drawingKey);
      setMarkupHistory(
        createMarkupHistory(
          ratingsParam === null
            ? stored
            : {
                ...stored,
                moveRatings: decodeMoveRatings(ratingsParam, movements.length),
              },
        ),
      );
    }
    setLoadedDrawingKey(drawingKey);
  }, [
    drawingKey,
    loadedDrawingKey,
    shouldLoadDrawingState,
    ratingsParam,
    movements.length,
  ]);

  useEffect(() => {
    if (isLoadingStoredDrawingState) return;
    if (ratingsParam !== lastRatingsParam.current) {
      lastRatingsParam.current = ratingsParam;
      setMarkupHistory((history) =>
        createMarkupHistory({
          ...history.present,
          moveRatings: decodeMoveRatings(ratingsParam ?? "", movements.length),
        }),
      );
      return;
    }
    const encoded = encodeMoveRatings(moveRatings, movements.length);
    if (encoded === (ratingsParam ?? "")) return;
    lastRatingsParam.current = encoded || null;
    setRatingParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (encoded) next.set("r", encoded);
        else next.delete("r");
        return next;
      },
      { replace: true },
    );
  }, [
    moveRatings,
    movements.length,
    ratingsParam,
    setRatingParams,
    isLoadingStoredDrawingState,
  ]);

  const hasUnsavedDrawings =
    annotations.length > 0 || Object.keys(moveRatings).length > 0;

  useEffect(() => {
    if (isLoadingStoredDrawingState) return;
    const saved = saveDrawingState(drawingKey, {
      annotations,
      moveRatings,
    });
    setDrawingPersistenceFailed(!saved);
  }, [
    annotations,
    drawingKey,
    loadedDrawingKey,
    moveRatings,
    isLoadingStoredDrawingState,
  ]);

  useEffect(() => {
    if (!hasUnsavedDrawings || !drawingPersistenceFailed) return;

    const warnAboutUnsavedDrawings = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Kept for browsers that still require the legacy signal. Browsers use
      // their own generic dialog text rather than displaying this value.
      event.returnValue = "Unsaved drawings";
    };

    window.addEventListener("beforeunload", warnAboutUnsavedDrawings);
    return () =>
      window.removeEventListener("beforeunload", warnAboutUnsavedDrawings);
  }, [drawingPersistenceFailed, hasUnsavedDrawings]);

  useEffect(() => {
    if (isLoadingStoredDrawingState) {
      previousMovementsRef.current = movements;
      return;
    }

    const previousMovements = previousMovementsRef.current;
    const commonPlacementCount = commonMovePlacementPrefixLength(
      previousMovements,
      movements,
    );

    if (commonPlacementCount < previousMovements.length) {
      setMarkupHistory((history) => {
        const retainValidRatings = (state: typeof history.present) => {
          const moveRatings = Object.fromEntries(
            Object.entries(state.moveRatings).filter(
              ([moveIndex]) => Number(moveIndex) < commonPlacementCount,
            ),
          );

          return Object.keys(moveRatings).length ===
            Object.keys(state.moveRatings).length
            ? state
            : { ...state, moveRatings };
        };

        return {
          past: history.past.map(retainValidRatings),
          present: retainValidRatings(history.present),
          future: history.future.map(retainValidRatings),
        };
      });
    }

    previousMovementsRef.current = movements;
  }, [isLoadingStoredDrawingState, movements]);

  useEffect(() => {
    if (game.state === GAME_STATE.EXPECTING_MEEPLE) {
      setSelectedTile(null);
    }
  }, [game.state]);

  return (
    <GameUiContext.Provider
      value={{
        isEditingPlacement,
        setIsEditingPlacement,
        selectedTile,
        setSelectedTile,
        hoveredPlaceholder,
        setHoveredPlaceholder,
        moveRatings,
        setMoveRating,
        activeDrawingTool,
        setActiveDrawingTool,
        annotationColor,
        setAnnotationColor,
        annotations,
        addAnnotation,
        updateAnnotation,
        deleteAnnotations,
        canUndoMarkup: markupHistory.past.length > 0,
        canRedoMarkup: markupHistory.future.length > 0,
        undoMarkup: handleUndoMarkup,
        redoMarkup: handleRedoMarkup,
        clearMarkup,
        drawingsVisible,
        setDrawingsVisible,
      }}
    >
      {children}
    </GameUiContext.Provider>
  );
}

export default function GameProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { gameStr, stackStr, position, version } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const playerNamesParam = searchParams.get("players") || "";
  const playerColorsParam = searchParams.get("colors") || "";

  const discardSuffix = position?.includes(".")
    ? position.slice(position.indexOf("."))
    : "";
  const recordedDocument = useMemo(() => {
    const gameString = `${version}/0${discardSuffix}/${stackStr}/${gameStr || ""}`;
    const playerNames = playerNamesParam ? playerNamesParam.split(",") : [];
    const playerColors = playerColorsParam ? playerColorsParam.split(",") : [];

    return parseGamePath(gameString, playerNames, playerColors);
  }, [
    gameStr,
    playerColorsParam,
    playerNamesParam,
    discardSuffix,
    stackStr,
    version,
  ]);

  const document = useMemo(
    () => ({
      ...recordedDocument,
      position: parseGamePosition(position || "").position,
    }),
    [recordedDocument, position],
  );

  const replay = useMemo(() => replayGame(document), [document]);
  const game = replay.game;
  const scoreHistory = useMemo(
    () => reviewScoreHistory(recordedDocument),
    [recordedDocument],
  );
  const lastPositionScores =
    scoreHistory.realized[scoreHistory.realized.length - 1];
  const drawingsKey = useMemo(
    () => drawingStorageKey(recordedDocument),
    [recordedDocument],
  );
  const updatePlayer = useCallback(
    (index: number, player: { name: string; color: string }) => {
      setSearchParams(
        (currentParams) =>
          updatePlayerSearchParams({
            ...player,
            index,
            players: game.players.map(({ name, colorCode }) => ({
              name,
              color: colorCode,
            })),
            searchParams: currentParams,
          }),
        { replace: true },
      );
    },
    [game.players, setSearchParams],
  );

  return (
    <GameDocumentContext.Provider
      value={{
        document,
        game,
        replay,
        lastPositionScores,
        scoreHistory,
        updatePlayer,
      }}
    >
      <GameUiProvider
        drawingKey={drawingsKey}
        game={game}
        movements={document.movements}
        shouldLoadDrawingState={
          !(location.state as { reviewMutation?: boolean } | null)
            ?.reviewMutation
        }
      >
        {children}
      </GameUiProvider>
    </GameDocumentContext.Provider>
  );
}
