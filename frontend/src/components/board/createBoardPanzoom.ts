import Panzoom, { type PanzoomObject } from "@panzoom/panzoom";
import { INITIAL_SCALE } from "./boardLayout";

export type BoardPanzoom = PanzoomObject & { isReady: () => boolean };

export default function createBoardPanzoom(
  element: HTMLElement,
  initialPan: { x: number; y: number },
): BoardPanzoom {
  let disposed = false;
  let ready = false;
  const camera = Panzoom(element, {
    canvas: true,
    startScale: INITIAL_SCALE,
    startX: initialPan.x,
    startY: initialPan.y,
    setTransform: (target, values) => {
      // Panzoom's queued initialization callbacks survive destroy(). A stale
      // camera must never overwrite the transform of its replacement.
      if (disposed) return;
      Panzoom.defaultOptions.setTransform!(target, values);
      if (
        values.scale === INITIAL_SCALE &&
        values.x === initialPan.x &&
        values.y === initialPan.y
      ) {
        ready = true;
      }
    },
  });

  return {
    ...camera,
    isReady: () => ready,
    destroy: () => {
      disposed = true;
      camera.destroy();
    },
  };
}
