import { useCallback } from "react";
import { useLocation, type NavigateOptions } from "react-router";
import useMyNavigate from "../hooks/useMyNavigate";
import useMoveSound from "../hooks/useMoveSound";
import { replayGame } from "../model/GameReplay";
import { formatGamePath } from "../model/GameCodec";
import { EncodedMovement, GameDocument } from "../model/GameDocument";
import { forkAtMeeplePlacement } from "../model/GameDocumentEdits";
import {
  moveReviewMovePosition,
  moveReviewPosition,
} from "../model/ReviewNavigation";
import { MOVEMENT_PARTS, ROTATION } from "../model/constants";
import Tile from "../model/Tile/Tile";
import { stackForSelectedTile } from "../model/remainingReviewTiles";
import { useGameDocument, useGameUi } from "./GameContext";
import { useReviewWorkspace } from "./ReviewWorkspaceContext";
import {
  reviewSnapshot,
  shouldPersistReviewMutation,
} from "./reviewWorkspaceModel";

function pathFor(document: GameDocument) {
  return `/${formatGamePath(document)}`;
}

export function useGameActions() {
  const { document, game, replay, lastPositionScores } = useGameDocument();
  const {
    selectedTile,
    setActiveDrawingTool,
    setIsEditingPlacement,
    setSelectedTile,
  } = useGameUi();
  const navigate = useMyNavigate();
  const location = useLocation();
  const playMoveSound = useMoveSound();
  const { currentWorkspace, recordMutation } = useReviewWorkspace();
  const pos = replay?.currentPosition ?? 0;
  const lastPosition = replay?.maxPosition ?? 0;

  const navigateToPosition = useCallback(
    (nextPosition: number, options?: NavigateOptions) => {
      setIsEditingPlacement(false);
      navigate(
        pathFor({
          ...document,
          position: Math.max(0, Math.min(nextPosition, lastPosition)),
        }),
        options,
      );
    },
    [document, lastPosition, navigate, setIsEditingPlacement],
  );

  const goFirst = useCallback(() => {
    navigateToPosition(0);
  }, [navigateToPosition]);

  const goBack = useCallback(
    (step: number) => {
      navigateToPosition(moveReviewPosition(pos, -1, step, lastPosition));
    },
    [lastPosition, navigateToPosition, pos],
  );

  const goNext = useCallback(
    (step: number) => {
      navigateToPosition(moveReviewPosition(pos, 1, step, lastPosition));
    },
    [lastPosition, navigateToPosition, pos],
  );

  const goPreviousMove = useCallback(() => {
    navigateToPosition(moveReviewMovePosition(pos, -1, lastPosition));
  }, [lastPosition, navigateToPosition, pos]);

  const goNextMove = useCallback(() => {
    navigateToPosition(moveReviewMovePosition(pos, 1, lastPosition));
  }, [lastPosition, navigateToPosition, pos]);

  const goLast = useCallback(() => {
    navigateToPosition(lastPosition);
  }, [lastPosition, navigateToPosition]);

  const goToPosition = useCallback(
    (nextPosition: number, options?: NavigateOptions) => {
      navigateToPosition(nextPosition, options);
    },
    [navigateToPosition],
  );

  const advance = useCallback(() => {
    // Finishing the meeple decision also performs scoring and starts the next
    // turn.
    const positionDelta = pos % MOVEMENT_PARTS === 1 ? MOVEMENT_PARTS - 1 : 1;
    playMoveSound();
    setIsEditingPlacement(false);
    navigate(pathFor({ ...document, position: pos + positionDelta }));
    return true;
  }, [document, navigate, playMoveSound, pos, setIsEditingPlacement]);

  const moveSelectedTileToPlaceholder = useCallback(
    (col: number, row: number) => {
      if (!selectedTile) return false;

      const rotate =
        selectedTile.col === col && selectedTile.row === row ? 1 : 0;
      const rotation = ((selectedTile.rotation || ROTATION.NONE) + rotate) % 4;
      setIsEditingPlacement(true);
      setSelectedTile({
        tile: selectedTile.tile,
        col,
        row,
        rotation,
      });
      return true;
    },
    [selectedTile, setIsEditingPlacement, setSelectedTile],
  );

  // A manual placement pauses for the meeple choice. An AI suggestion
  // includes that choice (zero means skip) and commits one complete turn.
  const commitPlacement = useCallback(
    (
      params: { tile: Tile; col: number; row: number; rotation: number },
      meeplePosition?: number,
    ) => {
      if (pos % MOVEMENT_PARTS !== 0) return false;
      if (!game.board.canPlaceTile(params)) return false;

      const movement: EncodedMovement = {
        col: params.col,
        row: params.row,
        rotation: params.rotation,
        meeplePosition: meeplePosition ?? 0,
      };
      const movementCountAtPosition = Math.floor(pos / MOVEMENT_PARTS);
      const movements = [
        ...document.movements.slice(0, movementCountAtPosition),
        movement,
      ];
      const discardPositions = document.discardPositions.filter(
        (discardPosition) => discardPosition <= movementCountAtPosition,
      );
      const { stack, usesManualTile } = stackForSelectedTile(
        document,
        game,
        params.tile,
      );

      const nextDocument = {
        ...document,
        position: pos + (meeplePosition === undefined ? 1 : MOVEMENT_PARTS),
        stack,
        movements,
        discardPositions,
      };
      if (meeplePosition !== undefined) {
        if (meeplePosition !== 0) {
          const preview = replayGame({
            ...nextDocument,
            position: pos + 1,
          }).game;
          if (!(meeplePosition in preview.availableMeepleSpots)) return false;
        }
        setIsEditingPlacement(false);
      }
      const beforeSnapshot = reviewSnapshot(
        document,
        game.players,
        lastPositionScores,
      );
      const mutationKind = usesManualTile ? "manual-tile" : "stack-tile";
      const continuesUnsavedReview = !shouldPersistReviewMutation({
        hasWorkspace: currentWorkspace !== null,
        isFrontierContinuation: pos === lastPosition,
        mutationKind,
      });
      if (!continuesUnsavedReview) {
        recordMutation(
          beforeSnapshot,
          reviewSnapshot(nextDocument, game.players),
          movementCountAtPosition + 1,
          mutationKind,
        );
      }
      playMoveSound();
      navigate(pathFor(nextDocument), {
        state: {
          reviewMutation: true,
          continuesUnsavedReview,
          previousRecentGameKey: continuesUnsavedReview
            ? beforeSnapshot.gameKey
            : undefined,
        },
      });
      return true;
    },
    [
      document,
      currentWorkspace,
      game,
      lastPosition,
      lastPositionScores,
      navigate,
      playMoveSound,
      pos,
      recordMutation,
      setIsEditingPlacement,
    ],
  );

  const confirmTilePlacement = useCallback(() => {
    if (!selectedTile || selectedTile.col === null || selectedTile.row === null)
      return false;
    const { tile, col, row, rotation } = selectedTile;
    return commitPlacement({ tile, col, row, rotation: rotation ?? 0 });
  }, [commitPlacement, selectedTile]);

  const cancelTilePlacement = useCallback(() => {
    if (pos % MOVEMENT_PARTS === 1) {
      setIsEditingPlacement(false);
      setSelectedTile(null);
      navigate(pathFor({ ...document, position: pos - 1 }));
      return true;
    }

    if (
      pos % MOVEMENT_PARTS !== 0 ||
      !selectedTile ||
      selectedTile.col === null ||
      selectedTile.row === null
    ) {
      return false;
    }

    setSelectedTile({
      tile: selectedTile.tile,
      col: null,
      row: null,
      rotation: null,
    });
    setIsEditingPlacement(false);
    return true;
  }, [
    document,
    navigate,
    pos,
    selectedTile,
    setIsEditingPlacement,
    setSelectedTile,
  ]);

  const discardTile = useCallback(() => {
    if (!selectedTile) return false;
    if (pos % MOVEMENT_PARTS !== 0) return false;
    if (game.board.canPlaceTileAnywhere(selectedTile.tile)) return false;

    const { stack, usesManualTile } = stackForSelectedTile(
      document,
      game,
      selectedTile.tile,
    );
    const movementCountAtPosition = Math.floor(pos / MOVEMENT_PARTS);

    const nextDocument = {
      ...document,
      stack,
      discardPositions: [
        ...document.discardPositions.filter(
          (discardPosition) => discardPosition <= movementCountAtPosition,
        ),
        movementCountAtPosition,
      ],
    };
    const beforeSnapshot = reviewSnapshot(
      document,
      game.players,
      lastPositionScores,
    );
    const mutationKind = usesManualTile ? "manual-tile" : "stack-tile";
    const continuesUnsavedReview = !shouldPersistReviewMutation({
      hasWorkspace: currentWorkspace !== null,
      isFrontierContinuation: pos === lastPosition,
      mutationKind,
    });
    if (!continuesUnsavedReview) {
      recordMutation(
        beforeSnapshot,
        reviewSnapshot(nextDocument, game.players),
        movementCountAtPosition + 1,
        mutationKind,
      );
    }
    playMoveSound();
    setIsEditingPlacement(false);
    setSelectedTile(null);
    navigate(pathFor(nextDocument), {
      state: {
        reviewMutation: true,
        previousRecentGameKey: continuesUnsavedReview
          ? beforeSnapshot.gameKey
          : undefined,
      },
    });
    return true;
  }, [
    document,
    currentWorkspace,
    game,
    lastPosition,
    lastPositionScores,
    navigate,
    playMoveSound,
    pos,
    recordMutation,
    selectedTile,
    setIsEditingPlacement,
    setSelectedTile,
  ]);

  const rotateSelectedTile = useCallback(() => {
    if (!selectedTile) return false;
    if (selectedTile.col === null) return false;
    if (selectedTile.row === null) return false;

    const rotation = ((selectedTile.rotation || ROTATION.NONE) + 1) % 4;
    setSelectedTile({
      tile: selectedTile.tile,
      col: selectedTile.col,
      row: selectedTile.row,
      rotation,
    });
    return true;
  }, [selectedTile, setSelectedTile]);

  const placeMeeple = useCallback(
    (spotId: number) => {
      const movementIndex = Math.floor((pos - 1) / MOVEMENT_PARTS);
      const nextDocument = forkAtMeeplePlacement(
        document,
        movementIndex,
        spotId,
      );
      const beforeSnapshot = reviewSnapshot(
        document,
        game.players,
        lastPositionScores,
      );
      const continuesUnsavedReview = Boolean(
        (
          location.state as {
            continuesUnsavedReview?: boolean;
          } | null
        )?.continuesUnsavedReview,
      );
      if (
        shouldPersistReviewMutation({
          hasWorkspace: currentWorkspace !== null,
          isFrontierContinuation: continuesUnsavedReview,
          mutationKind: "edit",
        })
      ) {
        recordMutation(
          beforeSnapshot,
          reviewSnapshot(nextDocument, game.players),
          movementIndex + 1,
        );
      }
      playMoveSound();
      setIsEditingPlacement(false);
      navigate(pathFor(nextDocument), {
        state: {
          reviewMutation: true,
          previousRecentGameKey:
            continuesUnsavedReview && currentWorkspace === null
              ? beforeSnapshot.gameKey
              : undefined,
        },
      });
      return true;
    },
    [
      document,
      currentWorkspace,
      game.players,
      lastPositionScores,
      location.state,
      navigate,
      playMoveSound,
      pos,
      recordMutation,
      setIsEditingPlacement,
    ],
  );

  const selectTile = useCallback(
    (tile: Tile | null) => {
      setActiveDrawingTool(null);
      setIsEditingPlacement(false);
      if (!tile) {
        setSelectedTile(null);
        return;
      }

      setSelectedTile({
        tile,
        row: null,
        col: null,
        rotation: null,
      });
    },
    [setActiveDrawingTool, setIsEditingPlacement, setSelectedTile],
  );

  return {
    advance,
    cancelTilePlacement,
    commitPlacement,
    confirmTilePlacement,
    discardTile,
    goBack,
    goFirst,
    goLast,
    goNext,
    goNextMove,
    goPreviousMove,
    goToPosition,
    lastPosition,
    moveSelectedTileToPlaceholder,
    placeMeeple,
    pos,
    rotateSelectedTile,
    selectTile,
  };
}
