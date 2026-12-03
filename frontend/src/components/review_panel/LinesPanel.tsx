import { useCallback, useId, useMemo, useRef, useState } from "react";
import { useGameDocument } from "../../state/GameContext";
import { useReviewWorkspace } from "../../state/ReviewWorkspaceContext";
import {
  defaultLineLabel,
  lineMoveCount,
  MAX_RECENT_REVIEWS,
  recentMoveNumber,
  reviewSnapshot,
  reviewWorkspaceTitle,
  type ReviewLineRecord,
  type ReviewSnapshot,
} from "../../state/reviewWorkspaceModel";
import "./LinesPanel.css";

function EditableName({
  kind,
  name,
  onRename,
  children,
  beforeActions,
  afterActions,
}: {
  kind: "analysis" | "variation" | "original line";
  name: string;
  onRename: (label: string | null) => Promise<void>;
  children: (editor: React.ReactNode | null) => React.ReactNode;
  beforeActions?: React.ReactNode;
  afterActions?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const errorId = useId();
  const pencilRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const focusNameInput = useCallback((input: HTMLInputElement | null) => {
    inputRef.current = input;
    if (input) {
      input.focus();
      input.select();
    }
  }, []);
  const finish = () => {
    setEditing(false);
    setSaveError(null);
    requestAnimationFrame(() => pencilRef.current?.focus());
  };
  const save = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (draft.trim() !== name) await onRename(draft.trim() || null);
      finish();
    } catch {
      setSaveError("Could not save this name. Please try again.");
      requestAnimationFrame(() => inputRef.current?.focus());
    } finally {
      setSaving(false);
    }
  };
  const editor = editing ? (
    <input
      aria-label={`Name of ${kind}`}
      aria-describedby={saveError ? errorId : undefined}
      className="lines-name-input"
      value={draft}
      disabled={saving}
      ref={focusNameInput}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter") {
          event.preventDefault();
          void save();
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish();
        }
      }}
      title="Leave blank to use the automatic name"
    />
  ) : null;

  return (
    <div className="lines-editable-name">
      {children(editor)}
      <div className="lines-name-actions">
        {beforeActions}
        <button
          aria-label={`Rename ${kind} “${name}”`}
          className="lines-rename"
          hidden={editing}
          ref={pencilRef}
          onClick={() => {
            setDraft(name);
            setSaveError(null);
            setEditing(true);
          }}
          title={`Rename ${kind}`}
          type="button"
        >
          <span className="lines-rename-icon" aria-hidden="true">
            ✎
          </span>
        </button>
        {editing && (
          <>
            <button
              aria-label={`Save ${kind} name`}
              className="lines-rename"
              disabled={saving}
              onClick={() => void save()}
              title="Save name"
              type="button"
            >
              <span aria-hidden="true">✓</span>
            </button>
            <button
              aria-label={`Cancel renaming ${kind}`}
              className="lines-rename"
              disabled={saving}
              onClick={finish}
              title="Cancel"
              type="button"
            >
              <span aria-hidden="true">×</span>
            </button>
          </>
        )}
        {afterActions}
      </div>
      {editing && saveError && (
        <p className="lines-name-error" id={errorId} role="alert">
          {saveError}
        </p>
      )}
    </div>
  );
}

function NameOpen({
  editing,
  onClick,
  ...props
}: React.ComponentProps<"button"> & { editing: boolean }) {
  if (editing) {
    return (
      <div className={props.className} style={props.style}>
        {props.children}
      </div>
    );
  }
  return <button {...props} onClick={onClick} />;
}

function relativeTime(timestamp: number) {
  const elapsed = Date.now() - timestamp;
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(timestamp);
}

function VariationTree({
  activeLineId,
  lines,
  onOpen,
  onRename,
  rootTitle,
}: {
  activeLineId: string | undefined;
  lines: ReviewLineRecord[];
  onOpen: (gamePath: string) => void;
  onRename: (lineId: string, label: string | null) => Promise<void>;
  rootTitle: string;
}) {
  const childrenByParent = useMemo(() => {
    const children = new Map<string | null, ReviewLineRecord[]>();
    for (const line of lines) {
      const siblings = children.get(line.parentId) ?? [];
      siblings.push(line);
      children.set(line.parentId, siblings);
    }
    return children;
  }, [lines]);

  const renderChildren = (parentId: string | null, depth: number) =>
    (childrenByParent.get(parentId) ?? []).map((line) => {
      const active = line.id === activeLineId;
      const siblings = childrenByParent.get(parentId) ?? [];
      const sameForkSiblings = siblings.filter(
        (sibling) => sibling.forkMove === line.forkMove,
      );
      const duplicateIndex = sameForkSiblings.findIndex(
        (sibling) => sibling.id === line.id,
      );
      const automaticTitle = defaultLineLabel(line);
      const children = childrenByParent.get(line.id) ?? [];
      const title =
        line.label ??
        (line.parentId === null
          ? rootTitle
          : `${automaticTitle}${duplicateIndex > 0 ? ` · ${duplicateIndex + 1}` : ""}`);
      const moveCount = lineMoveCount(line);
      return (
        <li key={line.id}>
          <EditableName
            kind={line.parentId === null ? "original line" : "variation"}
            name={title}
            onRename={(label) => onRename(line.id, label)}
          >
            {(editor) => (
              <NameOpen
                editing={!!editor}
                aria-current={active ? "page" : undefined}
                className={`review-line${active ? " is-active" : ""}`}
                onClick={() => onOpen(line.gamePath)}
                style={{ "--line-depth": depth } as React.CSSProperties}
                type="button"
              >
                <span className="review-line-rail" aria-hidden="true" />
                <span className="review-line-dot" aria-hidden="true" />
                <span className="review-line-copy">
                  <strong>{editor ?? title}</strong>
                  <small>
                    {line.parentId === null ? "Original" : "Variation"} ·{" "}
                    {moveCount === 0
                      ? "Starting position"
                      : `${moveCount} move${moveCount === 1 ? "" : "s"}`}
                  </small>
                </span>
                {active ? (
                  <span className="review-line-current">Current</span>
                ) : (
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    chevron_right
                  </span>
                )}
              </NameOpen>
            )}
          </EditableName>
          {children.length > 0 && <ul>{renderChildren(line.id, depth + 1)}</ul>}
        </li>
      );
    });

  return <ul className="review-line-tree">{renderChildren(null, 0)}</ul>;
}

function CurrentSnapshotLine({
  onOpen,
  snapshot,
}: {
  onOpen: (gamePath: string) => void;
  snapshot: ReviewSnapshot;
}) {
  const moveCount = lineMoveCount(snapshot);

  return (
    <ul className="review-line-tree">
      <li>
        <button
          aria-current="page"
          className="review-line is-active"
          onClick={() => onOpen(snapshot.gamePath)}
          style={{ "--line-depth": 0 } as React.CSSProperties}
          type="button"
        >
          <span className="review-line-rail" aria-hidden="true" />
          <span className="review-line-dot" aria-hidden="true" />
          <span className="review-line-copy">
            <strong>{snapshot.title}</strong>
            <small>
              Original ·{" "}
              {moveCount === 0
                ? "Starting position"
                : `${moveCount} move${moveCount === 1 ? "" : "s"}`}
            </small>
          </span>
          <span className="review-line-current">Current</span>
        </button>
      </li>
    </ul>
  );
}

export default function LinesPanel() {
  const [isStarringCurrent, setIsStarringCurrent] = useState(false);
  const [visibleRecentCount, setVisibleRecentCount] = useState(50);
  const [recentSearch, setRecentSearch] = useState("");
  const [starredSearch, setStarredSearch] = useState("");
  const { document, game, lastPositionScores } = useGameDocument();
  const currentSnapshot = useMemo(
    () => reviewSnapshot(document, game.players, lastPositionScores),
    [document, game.players, lastPositionScores],
  );
  const {
    activeLine,
    activeSnapshotIsCurrent,
    currentWorkspace,
    isLoading,
    lines,
    openGamePath,
    persistenceAvailable,
    recentReviews,
    recentWorkspaces,
    renameAnalysis,
    renameLine,
    removeRecentReview,
    removeWorkspace,
    setWorkspaceStarred,
    starReview,
    starredWorkspaces,
  } = useReviewWorkspace();
  const recentAnalyses = [
    ...recentWorkspaces
      .filter(({ id }) => id !== currentWorkspace?.id)
      .map((workspace) => ({
        id: workspace.id,
        kind: "workspace" as const,
        timestamp: workspace.updatedAt,
        workspace,
      })),
    ...recentReviews
      .filter(({ gameKey }) => gameKey !== currentSnapshot.gameKey)
      .map((review) => ({
        id: review.id,
        kind: "review" as const,
        timestamp: review.lastOpenedAt,
        review,
      })),
  ]
    .sort((left, right) => right.timestamp - left.timestamp)
    .slice(0, MAX_RECENT_REVIEWS);
  const searchTerms = recentSearch
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const filteredRecentAnalyses = recentAnalyses.filter((item) => {
    const searchableName =
      item.kind === "workspace"
        ? `${reviewWorkspaceTitle(item.workspace)} ${item.workspace.title}`
        : item.review.title;
    const normalizedName = searchableName.toLocaleLowerCase();
    return searchTerms.every((term) => normalizedName.includes(term));
  });
  const starredSearchTerms = starredSearch
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const filteredStarredWorkspaces = starredWorkspaces.filter((workspace) => {
    const normalizedName =
      `${reviewWorkspaceTitle(workspace)} ${workspace.title}`.toLocaleLowerCase();
    return starredSearchTerms.every((term) => normalizedName.includes(term));
  });
  const starCurrentSnapshot = async () => {
    if (isStarringCurrent) return;
    setIsStarringCurrent(true);
    try {
      await starReview(currentSnapshot);
    } finally {
      setIsStarringCurrent(false);
    }
  };

  return (
    <div className="lines-panel">
      <header className="panel-heading lines-panel-heading">
        <div>
          <span>Game analysis</span>
          <h1>Variations</h1>
        </div>
        <a className="lines-new-game" href="/">
          <span className="lines-new-game-plus" aria-hidden="true">
            +
          </span>
          New game
        </a>
      </header>

      {!persistenceAvailable && (
        <p className="lines-notice lines-notice--error" role="status">
          Browser storage is unavailable. This game still works, but review
          history and stars cannot be stored.
        </p>
      )}

      {isLoading ? (
        <div className="lines-loading" role="status">
          <span className="catalog-panel-spinner" aria-hidden="true" />
          Loading analysis…
        </div>
      ) : currentWorkspace ? (
        <section className="lines-current-workspace">
          <div className="lines-workspace-heading">
            <div>
              <small>Current analysis</small>
              <EditableName
                kind="analysis"
                name={reviewWorkspaceTitle(currentWorkspace)}
                onRename={(label) => renameAnalysis(currentWorkspace.id, label)}
                beforeActions={
                  <button
                    aria-label={
                      currentWorkspace.starred
                        ? "Remove current analysis from starred"
                        : "Star current analysis"
                    }
                    aria-pressed={currentWorkspace.starred}
                    className={`lines-current-star${currentWorkspace.starred ? " is-starred" : ""}`}
                    onClick={() =>
                      void setWorkspaceStarred(
                        currentWorkspace.id,
                        !currentWorkspace.starred,
                      )
                    }
                    title={
                      currentWorkspace.starred
                        ? "Unstar analysis"
                        : "Star analysis"
                    }
                    type="button"
                  >
                    <span aria-hidden="true">
                      {currentWorkspace.starred ? "★" : "☆"}
                    </span>
                    {currentWorkspace.starred ? "Starred" : "Star"}
                  </button>
                }
              >
                {(editor) => (
                  <h2>{editor ?? reviewWorkspaceTitle(currentWorkspace)}</h2>
                )}
              </EditableName>
            </div>
          </div>
          <VariationTree
            activeLineId={activeSnapshotIsCurrent ? activeLine?.id : undefined}
            lines={lines}
            onOpen={openGamePath}
            rootTitle={reviewWorkspaceTitle(currentWorkspace)}
            onRename={renameLine}
          />
          <p className="lines-help">
            Rewind and play a different move to add a variation. Continue from
            the end to extend the current line.
          </p>
          <button
            className="lines-delete-current"
            onClick={() => {
              if (
                confirm(
                  `Remove the analysis “${reviewWorkspaceTitle(currentWorkspace)}”? The current game will stay open.`,
                )
              ) {
                void removeWorkspace(currentWorkspace.id);
              }
            }}
            type="button"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              delete
            </span>
            Remove analysis
          </button>
        </section>
      ) : (
        <section className="lines-current-workspace">
          <div className="lines-workspace-heading">
            <div>
              <small>Current analysis</small>
              <EditableName
                kind="analysis"
                name={currentSnapshot.title}
                onRename={(label) => renameAnalysis(currentSnapshot, label)}
                beforeActions={
                  <button
                    aria-label="Star current analysis"
                    aria-pressed="false"
                    aria-busy={isStarringCurrent}
                    className="lines-current-star"
                    disabled={isStarringCurrent}
                    onClick={() => void starCurrentSnapshot()}
                    title="Star analysis"
                    type="button"
                  >
                    <span aria-hidden="true">
                      {isStarringCurrent ? "…" : "☆"}
                    </span>
                    {isStarringCurrent ? "Starring" : "Star"}
                  </button>
                }
              >
                {(editor) => <h2>{editor ?? currentSnapshot.title}</h2>}
              </EditableName>
            </div>
          </div>
          <CurrentSnapshotLine
            onOpen={openGamePath}
            snapshot={currentSnapshot}
          />
          <p className="lines-help">
            Rewind and play a different move to add a variation. Continue from
            the end to extend the current line.
          </p>
        </section>
      )}

      {starredWorkspaces.length > 0 && (
        <section className="lines-library-section">
          <header>
            <h2>Starred analyses</h2>
            <span role="status">
              {starredSearchTerms.length > 0
                ? `${filteredStarredWorkspaces.length} / ${starredWorkspaces.length}`
                : starredWorkspaces.length}
            </span>
          </header>
          <input
            aria-label="Search starred analyses"
            className="lines-library-search"
            type="search"
            placeholder="Search by name or player…"
            value={starredSearch}
            onChange={(event) => setStarredSearch(event.target.value)}
          />
          {filteredStarredWorkspaces.length === 0 && (
            <p className="lines-help">No matching analyses.</p>
          )}
          <ul className="review-library-list">
            {filteredStarredWorkspaces.map((workspace) => (
              <li key={workspace.id}>
                <div className="review-library-row">
                  <EditableName
                    kind="analysis"
                    name={reviewWorkspaceTitle(workspace)}
                    onRename={(label) => renameAnalysis(workspace.id, label)}
                    beforeActions={
                      <button
                        aria-label={`Remove ${reviewWorkspaceTitle(workspace)} from starred analyses`}
                        aria-pressed="true"
                        className="review-library-star is-starred"
                        onClick={() =>
                          void setWorkspaceStarred(workspace.id, false)
                        }
                        title="Unstar analysis"
                        type="button"
                      >
                        <span aria-hidden="true">★</span>
                      </button>
                    }
                    afterActions={
                      <button
                        aria-label={`Delete ${reviewWorkspaceTitle(workspace)} analysis`}
                        className="review-library-delete"
                        onClick={() => {
                          if (
                            confirm(
                              `Delete “${reviewWorkspaceTitle(workspace)}” from this browser? All its variations will also be deleted.`,
                            )
                          ) {
                            void removeWorkspace(workspace.id);
                          }
                        }}
                        title="Delete analysis"
                        type="button"
                      >
                        <span className="material-symbols-outlined">
                          delete
                        </span>
                      </button>
                    }
                  >
                    {(editor) => (
                      <NameOpen
                        editing={!!editor}
                        className="review-library-open"
                        onClick={() => openGamePath(workspace.lastGamePath)}
                        type="button"
                      >
                        <span className="review-library-icon review-library-star-icon">
                          ★
                        </span>
                        <span>
                          <strong>
                            {editor ?? reviewWorkspaceTitle(workspace)}
                          </strong>
                          <small>
                            {workspace.lineCount} line
                            {workspace.lineCount === 1 ? "" : "s"} ·{" "}
                            {relativeTime(workspace.updatedAt)}
                          </small>
                        </span>
                        <span
                          className="material-symbols-outlined"
                          aria-hidden="true"
                        >
                          chevron_right
                        </span>
                      </NameOpen>
                    )}
                  </EditableName>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recentAnalyses.length > 0 && (
        <section className="lines-library-section">
          <header>
            <h2>Recent analyses</h2>
            <span role="status">
              {searchTerms.length > 0
                ? `${filteredRecentAnalyses.length} / ${recentAnalyses.length}`
                : recentAnalyses.length}
            </span>
          </header>
          <input
            aria-label="Search recent analyses"
            className="lines-library-search"
            type="search"
            placeholder="Search by name or player…"
            value={recentSearch}
            onChange={(event) => {
              setRecentSearch(event.target.value);
              setVisibleRecentCount(50);
            }}
          />
          {filteredRecentAnalyses.length === 0 && (
            <p className="lines-help">No matching analyses.</p>
          )}
          <ul className="review-library-list">
            {filteredRecentAnalyses.slice(0, visibleRecentCount).map((item) => {
              const workspace =
                item.kind === "workspace" ? item.workspace : null;
              const review = item.kind === "review" ? item.review : null;
              const title =
                (workspace ? reviewWorkspaceTitle(workspace) : review?.title) ??
                "Untitled analysis";
              const gamePath =
                workspace?.lastGamePath ?? review?.gamePath ?? "/";
              return (
                <li key={`${item.kind}-${item.id}`}>
                  <div className="review-library-row">
                    <EditableName
                      kind="analysis"
                      name={title}
                      onRename={(label) =>
                        renameAnalysis(workspace?.id ?? review!, label)
                      }
                      beforeActions={
                        <button
                          aria-label={`Star ${title} analysis`}
                          aria-pressed="false"
                          className="review-library-star"
                          onClick={() =>
                            workspace
                              ? void setWorkspaceStarred(workspace.id, true)
                              : void starReview(review!)
                          }
                          title="Star analysis"
                          type="button"
                        >
                          <span aria-hidden="true">☆</span>
                        </button>
                      }
                      afterActions={
                        <button
                          aria-label={`Delete ${title} analysis`}
                          className="review-library-delete"
                          onClick={() => {
                            if (
                              confirm(
                                `Delete “${title}” from this browser?${workspace ? " All its variations will also be deleted." : ""}`,
                              )
                            ) {
                              if (workspace) {
                                void removeWorkspace(workspace.id);
                              } else {
                                void removeRecentReview(review!.id);
                              }
                            }
                          }}
                          title="Delete analysis"
                          type="button"
                        >
                          <span className="material-symbols-outlined">
                            delete
                          </span>
                        </button>
                      }
                    >
                      {(editor) => (
                        <NameOpen
                          editing={!!editor}
                          className="review-library-open"
                          onClick={() => openGamePath(gamePath)}
                          type="button"
                        >
                          <span className="review-library-icon material-symbols-outlined">
                            schedule
                          </span>
                          <span>
                            <strong>{editor ?? title}</strong>
                            <small>
                              {workspace
                                ? `${workspace.lineCount} line${workspace.lineCount === 1 ? "" : "s"}`
                                : `Move ${recentMoveNumber(review!)}`}{" "}
                              · {relativeTime(item.timestamp)}
                            </small>
                          </span>
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            chevron_right
                          </span>
                        </NameOpen>
                      )}
                    </EditableName>
                  </div>
                </li>
              );
            })}
          </ul>
          {filteredRecentAnalyses.length > visibleRecentCount && (
            <button
              className="lines-new-game lines-show-more"
              onClick={() => setVisibleRecentCount((count) => count + 50)}
              type="button"
            >
              Show more analyses
            </button>
          )}
        </section>
      )}

      <footer className="lines-storage-note">
        <span className="material-symbols-outlined" aria-hidden="true">
          info
        </span>
        The {MAX_RECENT_REVIEWS} most recent analyses are kept automatically.
        Starred analyses remain until you unstar or delete them. Everything is
        stored only in this browser.
      </footer>
    </div>
  );
}
