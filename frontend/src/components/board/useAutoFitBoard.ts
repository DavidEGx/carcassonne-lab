import { useEffect, useRef, type RefObject } from "react";
import type { BoardPanzoom } from "./createBoardPanzoom";
import { autoFitTarget, type Rect } from "./autoFitBoard";

const OVERLAYS =
  ".navigation, .tile-timeline, .tile-timeline-footer, .tile-timeline-toggle, .turn-panel, .total-score-balance, .score-balance-meeples, .players_panel--mobile";

export default function useAutoFitBoard(
  boardRef: RefObject<HTMLElement | null>,
  zoomRef: RefObject<HTMLDivElement | null>,
  panzoomRef: RefObject<BoardPanzoom | null>,
  enabled: boolean,
  margin: number,
) {
  const fitOnLoadRef = useRef(enabled);
  useEffect(() => {
    const board = boardRef.current;
    const zoom = zoomRef.current;
    const panzoom = panzoomRef.current;
    const panel = board?.parentElement;
    if (!enabled || !board || !zoom || !panzoom || !panel) return;

    let frame = 0;
    let settlingTimer = 0;
    let cameraTimer = 0;
    let cameraSettlesAt = 0;
    const fit = () => {
      frame = 0;
      if (!panzoom.isReady()) {
        schedule();
        return;
      }
      if (performance.now() < cameraSettlesAt) {
        window.clearTimeout(cameraTimer);
        cameraTimer = window.setTimeout(
          schedule,
          cameraSettlesAt - performance.now() + 16,
        );
        return;
      }
      const viewport = board.getBoundingClientRect();
      if (!viewport.width || !viewport.height) return;
      // Panzoom queues its initial zoom and pan separately. Its state can
      // already describe the next frame while tile bounds describe this one.
      const scaleBeforeFit = panzoom.getScale();
      const panBeforeFit = panzoom.getPan();
      const originX = viewport.left + zoom.offsetLeft + zoom.offsetWidth / 2;
      const originY = viewport.top + zoom.offsetTop + zoom.offsetHeight / 2;
      const renderedCamera = zoom.getBoundingClientRect();
      if (
        Math.abs(renderedCamera.width - zoom.offsetWidth * scaleBeforeFit) >
          0.5 ||
        Math.abs(
          renderedCamera.left -
            (originX +
              scaleBeforeFit * (panBeforeFit.x - zoom.offsetWidth / 2)),
        ) > 0.5 ||
        Math.abs(
          renderedCamera.top -
            (originY +
              scaleBeforeFit * (panBeforeFit.y - zoom.offsetHeight / 2)),
        ) > 0.5
      ) {
        schedule();
        return;
      }
      const padding = margin;
      const tiles = [
        ...zoom.querySelectorAll<HTMLElement>(
          ".tile-container, .placeholder, .placing",
        ),
      ]
        .map((tile) => tile.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      if (!tiles.length) return;
      const bounds: Rect = {
        left: Math.min(...tiles.map((r) => r.left)),
        right: Math.max(...tiles.map((r) => r.right)),
        top: Math.min(...tiles.map((r) => r.top)),
        bottom: Math.max(...tiles.map((r) => r.bottom)),
      };
      const overlays = [...panel.querySelectorAll<HTMLElement>(OVERLAYS)]
        .map((element) => element.getBoundingClientRect())
        .filter(
          (r) =>
            r.width &&
            r.height &&
            r.right > viewport.left &&
            r.left < viewport.right &&
            r.bottom > viewport.top &&
            r.top < viewport.bottom,
        )
        .map((r) => ({
          left: r.left - padding,
          right: r.right + padding,
          top: r.top - padding,
          bottom: r.bottom + padding,
        }));
      const target = autoFitTarget(
        bounds,
        {
          left: viewport.left + padding,
          right: viewport.right - padding,
          top: viewport.top + padding,
          bottom: viewport.bottom - padding,
        },
        overlays,
        (panzoom.getOptions().maxScale ?? 4) / scaleBeforeFit,
      );
      if (!target || target.ratio <= 0) return;
      const fittingOnLoad = fitOnLoadRef.current;
      fitOnLoadRef.current = false;
      // Refit in either direction, but avoid restarting the camera animation
      // for unchanged geometry or subpixel differences after a previous fit.
      if (
        Math.abs(target.ratio - 1) *
          Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top) <=
          0.5 &&
        target.distance <= 0.5
      )
        return;
      const scale = scaleBeforeFit * target.ratio;
      const pan = panBeforeFit;
      const x =
        pan.x +
        (target.x -
          originX -
          target.ratio * ((bounds.left + bounds.right) / 2 - originX)) /
          scale;
      const y =
        pan.y +
        (target.y -
          originY -
          target.ratio * ((bounds.top + bounds.bottom) / 2 - originY)) /
          scale;
      const animate =
        !fittingOnLoad &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      panzoom.setOptions({ minScale: Math.min(0.125, scale) });
      panzoom.zoom(scale, { animate, duration: 200, force: true });
      panzoom.pan(x, y, { animate, duration: 200, force: true });
      // Panzoom updates its state before CSS finishes the animation. Wait for
      // matching rendered geometry before handling another layout change.
      cameraSettlesAt = performance.now() + (animate ? 220 : 32);
      window.clearTimeout(cameraTimer);
      cameraTimer = window.setTimeout(schedule, animate ? 240 : 48);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(fit);
    };
    const resize = new ResizeObserver(schedule);
    const observeOverlays = () => {
      resize.disconnect();
      resize.observe(board);
      panel
        .querySelectorAll(OVERLAYS)
        .forEach((element) => resize.observe(element));
    };
    const mutation = new MutationObserver((records) => {
      // Ignore our camera transforms and pointer-following preview updates.
      if (
        !records.some(
          (r) =>
            r.target !== zoom &&
            !(
              r.target instanceof Element && r.target.closest(".floating-tile")
            ),
        )
      )
        return;
      observeOverlays();
      // Read final geometry after rotation/layout transitions have settled.
      window.clearTimeout(settlingTimer);
      settlingTimer = window.setTimeout(schedule, 220);
      schedule();
    });
    mutation.observe(panel, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    observeOverlays();
    schedule();
    return () => {
      resize.disconnect();
      mutation.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(settlingTimer);
      window.clearTimeout(cameraTimer);
    };
  }, [boardRef, zoomRef, panzoomRef, enabled, margin]);
}
