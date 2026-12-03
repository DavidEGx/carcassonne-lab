import { beforeEach, describe, expect, it, vi } from "vitest";
import Panzoom from "@panzoom/panzoom";
import createBoardPanzoom from "./createBoardPanzoom";
import { INITIAL_SCALE } from "./boardLayout";

vi.mock("@panzoom/panzoom", () => ({
  default: Object.assign(
    vi.fn(() => ({ destroy: vi.fn() })),
    {
      defaultOptions: {
        setTransform: (
          element: HTMLElement,
          values: { x: number; y: number; scale: number },
        ) => {
          element.style.transform = `scale(${values.scale}) translate(${values.x}px, ${values.y}px)`;
        },
      },
    },
  ),
}));

beforeEach(() => vi.clearAllMocks());

function setupCamera(element = { style: { transform: "" } } as HTMLElement) {
  const initialPan = { x: 120, y: 80 };
  const camera = createBoardPanzoom(element, initialPan);
  const calls = vi.mocked(Panzoom).mock.calls;
  const render = calls[calls.length - 1][1]!.setTransform!;
  return { element, camera, initialPan, render };
}

describe("board camera initialization", () => {
  it("waits for the deferred initial pan, even when the initial zoom has rendered", () => {
    const { element, camera, initialPan, render } = setupCamera();
    expect(camera.isReady()).toBe(false);
    render(element, { x: 0, y: 0, scale: INITIAL_SCALE, isSVG: false });
    expect(camera.isReady()).toBe(false);
    render(element, { ...initialPan, scale: INITIAL_SCALE, isSVG: false });
    expect(camera.isReady()).toBe(true);
  });

  it("ignores an old camera's queued pan after a replacement has fitted the board", () => {
    const first = setupCamera();
    first.camera.destroy();
    const replacement = setupCamera(first.element);
    replacement.render(first.element, {
      ...replacement.initialPan,
      scale: INITIAL_SCALE,
      isSVG: false,
    });
    replacement.render(first.element, {
      x: -80,
      y: -60,
      scale: 3,
      isSVG: false,
    });
    const fittedTransform = first.element.style.transform;
    first.render(first.element, {
      ...first.initialPan,
      scale: INITIAL_SCALE,
      isSVG: false,
    });
    expect(first.element.style.transform).toBe(fittedTransform);
    expect(first.camera.isReady()).toBe(false);
    expect(replacement.camera.isReady()).toBe(true);
  });
});
