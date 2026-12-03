import { useContext, useEffect, useRef, useState } from "react";
import ShareIcon from "./ShareIcon";
import {
  boardScreenshot,
  type ScreenshotSummary,
} from "./board/boardScreenshot";
import { useGameDocument, useGameUi } from "../state/GameContext";
import { SettingsContext } from "../state/SettingsContext";
import { GAME_STATE } from "../model/constants";
import {
  nativeBoardShare,
  canShareBoardImage,
  canNativeShareBoard,
} from "./board/nativeBoardShare";
import "./ShareControl.css";

export default function ShareControl({ mobile = false }: { mobile?: boolean }) {
  const { game } = useGameDocument();
  const { selectedTile } = useGameUi();
  const { settings } = useContext(SettingsContext);
  const nextTile =
    game.state === GAME_STATE.GAME_OVER
      ? null
      : game.state === GAME_STATE.EXPECTING_TILE && selectedTile
        ? selectedTile.tile
        : game.stack.tiles[0];
  const summary: ScreenshotSummary = {
    players: game.players.map((player) => ({
      score: player.score,
      color: player.color,
    })),
    turnColor:
      game.state === GAME_STATE.GAME_OVER ? null : game.activePlayer.color,
    nextTile: nextTile
      ? {
          id: nextTile.id,
          rotation:
            game.state === GAME_STATE.EXPECTING_TILE
              ? (selectedTile?.rotation ?? 0)
              : 0,
        }
      : null,
    artStyle: settings.art_style,
  };
  const [nativeDesktopShare] = useState(() =>
    mobile ? false : canNativeShareBoard(window.location.href),
  );
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [download, setDownload] = useState<Blob | null>(null);
  const [preparedShare, setPreparedShare] = useState<{
    image: Blob;
    signature: string;
  } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    root.current
      ?.querySelector<HTMLButtonElement>(".share-options button")
      ?.focus();
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (!status || busy || download || preparedShare) return;
    const timer = window.setTimeout(() => setStatus(""), 4000);
    return () => window.clearTimeout(timer);
  }, [status, busy, download, preparedShare]);

  const copyUrl = async () => {
    setPreparedShare(null);
    setOpen(false);
    button.current?.focus();
    setDownload(null);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus("URL copied");
    } catch {
      setStatus("Unable to copy URL");
    }
  };

  const copyScreenshot = async () => {
    setPreparedShare(null);
    setOpen(false);
    button.current?.focus();
    setBusy(true);
    setDownload(null);
    setStatus("Preparing screenshot…");
    const image = boardScreenshot(summary);
    try {
      // Start the clipboard write during the click, before async rendering finishes.
      if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
        throw new Error("Image clipboard unavailable");
      }
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": image }),
      ]);
      setStatus("Screenshot copied");
    } catch {
      try {
        setDownload(await image);
        setStatus("Clipboard unavailable. Download the screenshot instead.");
      } catch {
        setStatus("Unable to create screenshot");
      }
    } finally {
      setBusy(false);
    }
  };

  const shareScreenshot = async () => {
    setOpen(false);
    button.current?.focus();
    if (typeof navigator.share !== "function") {
      setStatus("This browser doesn’t support the native share menu.");
      return;
    }
    const href = window.location.href;
    if (!canShareBoardImage()) {
      setPreparedShare(null);
      setDownload(null);
      const result = await nativeBoardShare(null, href);
      setStatus(
        result === "shared" || result === "cancelled"
          ? ""
          : "Unable to open the share menu. Please try again.",
      );
      return;
    }
    // Reuse a prepared file only while the position, board view and theme match.
    const signature =
      href +
      document.querySelector("main.board")?.outerHTML +
      document.documentElement.getAttribute("data-theme") +
      document.documentElement.style.cssText +
      JSON.stringify(summary);
    setBusy(true);
    setDownload(null);
    setStatus("Preparing screenshot…");
    try {
      const image =
        preparedShare?.signature === signature
          ? preparedShare.image
          : await boardScreenshot(summary);
      const result = await nativeBoardShare(image, href);
      if (result === "retry" && preparedShare?.signature !== signature) {
        setPreparedShare({ image, signature });
        setStatus("Screenshot ready. Tap Share again.");
      } else {
        setPreparedShare(null);
        if (result === "shared" || result === "cancelled") {
          setStatus("");
        } else if (result === "unavailable") {
          setStatus("This browser doesn’t support the native share menu.");
        } else if (result === "retry") {
          setStatus(
            "Your browser blocked the share menu. Check this site’s sharing permissions.",
          );
        } else {
          setStatus("Unable to open the share menu. Please try again.");
        }
      }
    } catch {
      setPreparedShare(null);
      setStatus("Unable to create screenshot");
    } finally {
      setBusy(false);
    }
  };

  const downloadImage = () => {
    if (!download) return;
    const url = URL.createObjectURL(download);
    const link = document.createElement("a");
    link.href = url;
    link.download = "carcassonne-board.png";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className={`share-control${mobile ? " share-control-mobile" : ""}`}
      ref={root}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label="Share current game"
        aria-expanded={mobile ? undefined : open}
        disabled={busy}
        className={
          mobile ? "mobile-quick-setting" : "icon-button share-game-control"
        }
        title="Share current game"
        onClick={() => {
          if (mobile) {
            void shareScreenshot();
            return;
          }
          setOpen(!open);
          setStatus("");
          setDownload(null);
        }}
      >
        {mobile ? (
          <span className="quick-setting-label">
            <ShareIcon />
            Share
          </span>
        ) : (
          <ShareIcon />
        )}
      </button>
      {!mobile && open && (
        <div
          className="share-options"
          role="group"
          aria-label="Share current game"
        >
          <button
            type="button"
            disabled={busy}
            aria-label="Copy board screenshot"
            title="Copy board screenshot"
            onClick={() => void copyScreenshot()}
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            >
              <path d="M4 6h4l2-3h4l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            Screenshot
          </button>
          <button
            type="button"
            disabled={busy}
            aria-label="Copy game URL"
            title="Copy game URL"
            onClick={() => void copyUrl()}
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                d="m10 13 4-4m-6 6-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 2 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0"
                transform="translate(1 1)"
              />
            </svg>
            Link
          </button>
          {nativeDesktopShare && (
            <button
              type="button"
              disabled={busy}
              aria-label="Share screenshot and URL using the system share menu"
              title="Share screenshot and URL using the system share menu"
              onClick={() => void shareScreenshot()}
            >
              <ShareIcon />
              Share…
            </button>
          )}
        </div>
      )}
      {!open && status && (
        <div className="share-feedback">
          <span role="status" aria-live="polite">
            {status}
          </span>
          {download && (
            <button type="button" onClick={downloadImage}>
              Download image
            </button>
          )}
        </div>
      )}
    </div>
  );
}
