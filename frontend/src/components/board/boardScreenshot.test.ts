import { describe, expect, test, vi, afterEach } from "vitest";
import {
  boardScreenshot,
  screenshotFrame,
  boardImageHasContent,
  materializeTileArtwork,
  screenshotSummary,
  screenshotScores,
  screenshotBrand,
  rasterizeScreenshotWordmark,
} from "./boardScreenshot";

const { toCanvas, getFontEmbedCSS } = vi.hoisted(() => ({
  toCanvas: vi.fn(),
  getFontEmbedCSS: vi.fn(async () => "@font-face{}"),
}));
vi.mock("html-to-image", () => ({ toCanvas, getFontEmbedCSS }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("board screenshot sizing", () => {
  test("centres an early board within the wider summary bar", () => {
    const frame = screenshotFrame(
      [{ left: -60, top: -60, right: 120, bottom: 120 }],
      { left: 0, top: 0 },
      88,
    );
    const leftSpace = -60 - frame.left;
    const rightSpace = frame.width - (120 - frame.left);
    expect(leftSpace).toBe(rightSpace);
    expect(frame.width).toBe(700);
  });
  test("reserves footer space while keeping the entire image within 2400 pixels", () => {
    const frame = screenshotFrame(
      [{ left: 0, top: 0, right: 60, bottom: 4200 }],
      { left: 0, top: 0 },
      180,
    );
    expect(frame.width).toBe(700);
    expect(frame.height).toBe(4428);
    expect(frame.height * frame.pixelRatio).toBe(2400);
  });
  test("fits all cells including negative coordinates and the placeholder ring", () => {
    const frame = screenshotFrame(
      [
        { left: -120, top: -60, right: -60, bottom: 0 },
        { left: 300, top: 180, right: 360, bottom: 240 },
      ],
      { left: 0, top: 0 },
    );
    expect(frame).toEqual({
      left: -144,
      top: -84,
      width: 528,
      height: 348,
      pixelRatio: 100 / 60,
    });
  });
  test("keeps image dimensions within 2400 pixels for a long board", () => {
    const frame = screenshotFrame(
      [{ left: 0, top: 0, right: 4200, bottom: 600 }],
      { left: 0, top: 0 },
    );
    expect(frame.width * frame.pixelRatio).toBe(2400);
    expect(frame.height * frame.pixelRatio).toBeLessThan(2400);
  });
});

test("one bar shows brand left, coloured scores centre and turn with tile right", () => {
  const createElement = () => ({
    style: {},
    dataset: {},
    textContent: "",
    className: "",
    children: [] as unknown[],
    append(...children: unknown[]) {
      this.children.push(...children);
    },
  });
  vi.stubGlobal("document", {
    createElement,
    createTextNode: (text: string) => text,
  });
  const summary = {
    players: [
      { score: 42, color: "red" },
      { score: 37, color: "blue" },
    ],
    turnColor: "blue",
    nextTile: { id: 12, rotation: 1 },
    artStyle: "abstractsonne",
  };
  const footer = screenshotSummary(summary) as unknown as ReturnType<
    typeof createElement
  >;
  const scores = screenshotScores(summary) as unknown as ReturnType<
    typeof createElement
  >;
  const brand = screenshotBrand() as unknown as ReturnType<
    typeof createElement
  >;
  const [footerBrand, footerScores, next] = footer.children as ReturnType<
    typeof createElement
  >[];
  const [logo, wordmark] = brand.children as ReturnType<typeof createElement>[];
  const [turn, tile] = next.children as ReturnType<typeof createElement>[];
  expect(logo).toEqual(expect.objectContaining({ src: "/icons/icon-192.png" }));
  expect(brand.className).toBe("app-brand");
  expect(wordmark.children).toEqual([
    expect.objectContaining({ textContent: "Carcassonne" }),
    expect.objectContaining({ textContent: "Lab" }),
  ]);
  expect(brand.style).toEqual(
    expect.objectContaining({ justifySelf: "start" }),
  );
  expect(footerBrand.className).toBe("app-brand");
  expect(footer.style).toEqual(
    expect.objectContaining({
      display: "grid",
      gridTemplateColumns: "1fr auto 1fr",
      height: "88px",
    }),
  );
  expect(footerScores.children).toEqual([
    expect.objectContaining({ textContent: "42" }),
    " - ",
    expect.objectContaining({ textContent: "37" }),
  ]);
  expect(scores.children).toEqual([
    expect.objectContaining({
      textContent: "42",
      style: expect.objectContaining({ color: "var(--red-player-color, red)" }),
    }),
    " - ",
    expect.objectContaining({
      textContent: "37",
      style: expect.objectContaining({
        color: "var(--blue-player-color, blue)",
      }),
    }),
  ]);
  expect(turn.textContent).toBe("Your turn ");
  expect(next.style).toEqual(
    expect.objectContaining({
      backgroundColor: "var(--blue-player-color, blue)",
      padding: "6px 6px 6px 12px",
    }),
  );
  expect(turn.style).toEqual(
    expect.objectContaining({
      color: "var(--main-bg-color)",
      whiteSpace: "nowrap",
    }),
  );
  expect(tile.className).toBe("tile tile12 abstractsonne");
  expect(tile.style).toEqual(
    expect.objectContaining({
      transform: "rotate(90deg)",
      border: "none",
      width: "60px",
      height: "60px",
      boxSizing: "border-box",
    }),
  );
  const ended = screenshotSummary({
    ...summary,
    turnColor: null,
    nextTile: null,
  }) as unknown as ReturnType<typeof createElement>;
  expect(ended.children).toHaveLength(3);
  const endedNext = ended.children[2] as ReturnType<typeof createElement>;
  expect(endedNext.children).toEqual([
    expect.objectContaining({ textContent: "Game over" }),
  ]);
});

test("raster wordmark leaves six pixels after the first word's ink bounds", async () => {
  const name = {
    color: "#123",
    fontWeight: "800",
    fontSize: "18px",
    fontFamily: "Manrope",
  };
  const lab = { ...name, color: "#456", fontWeight: "600" };
  const wordmark = {
    querySelector: (selector: string) => (selector === "strong" ? name : lab),
    replaceChildren: vi.fn(),
  };
  const context = {
    font: "",
    fillStyle: "",
    measureText: (text: string) =>
      text === "Carcassonne"
        ? { width: 100, actualBoundingBoxRight: 102 }
        : { width: 30, actualBoundingBoxRight: 29 },
    scale: vi.fn(),
    fillText: vi.fn(),
  };
  const image = { style: {}, src: "", alt: "" };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toDataURL: () => "data:image/png;base64,title",
  };
  const load = vi.fn().mockResolvedValue([]);
  vi.stubGlobal("document", {
    fonts: { load },
    createElement: (tag: string) => (tag === "canvas" ? canvas : image),
  });
  vi.stubGlobal("getComputedStyle", (element: unknown) => element);
  await rasterizeScreenshotWordmark({
    querySelector: () => wordmark,
  } as unknown as HTMLElement);
  expect(load).toHaveBeenCalledWith("800 18px Manrope");
  expect(load).toHaveBeenCalledWith("600 18px Manrope");
  expect(context.fillText).toHaveBeenNthCalledWith(1, "Carcassonne", 0, 20);
  expect(context.fillText).toHaveBeenNthCalledWith(2, "Lab", 108, 20);
  expect(wordmark.replaceChildren).toHaveBeenCalledWith(image);
  expect(canvas.width).toBe(280);
});

function setupBoard(blank = false) {
  const zoom = { style: { transform: "scale(9)" } };
  const rotation = { style: { transform: "rotate(90deg)" } };
  const label = { style: {}, textContent: "", remove: vi.fn() };
  const count = { remove: vi.fn() };
  const lastPlayed = { classList: { remove: vi.fn() } };
  const host = {
    style: {},
    setAttribute: vi.fn(),
    append: vi.fn(),
    remove: vi.fn(),
  };
  const sample = {
    getContext: () => ({
      drawImage: vi.fn(),
      getImageData: () => ({
        data: new Uint8ClampedArray(
          blank
            ? [0, 0, 0, 255, 0, 0, 0, 255]
            : [30, 30, 30, 255, 100, 150, 70, 255],
        ),
      }),
    }),
  };
  const placeholder = {
    dataset: { placeholderName: "a", labelRotation: "-90" },
    querySelector: () => null,
    append: vi.fn(),
  };
  const copy = {
    style: {},
    setAttribute: vi.fn(),
    append: vi.fn(),
    remove: vi.fn(),
    querySelector: (selector: string) =>
      selector === ".board-zoom-layer"
        ? zoom
        : selector === ".board-rotation-layer"
          ? rotation
          : null,
    querySelectorAll: (selector: string) =>
      selector === ".last-played"
        ? [lastPlayed]
        : selector === "[data-placeholder-name]"
          ? [placeholder]
          : selector === "[data-placeholder-count]"
            ? [count]
            : selector === "svg *" ||
                selector === ".tile:not(.meeple-position-reference)"
              ? []
              : [
                  {
                    getBoundingClientRect: () => ({
                      left: -60,
                      top: 180,
                      right: 180,
                      bottom: 600,
                      width: 240,
                    }),
                  },
                ],
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  };
  const liveZoom = "translate(100px, 50px) scale(4)";
  const source = {
    style: { transform: liveZoom },
    cloneNode: vi.fn(() => copy),
    parentElement: { append: vi.fn() },
    querySelector: () => ({ style: { transform: "rotate(90deg)" } }),
  };
  vi.stubGlobal("document", {
    querySelector: () => source,
    createElement: (tag: string) =>
      tag === "div"
        ? host
        : tag === "canvas"
          ? sample
          : tag === "style"
            ? { textContent: "" }
            : label,
    fonts: { ready: Promise.resolve() },
  });
  vi.stubGlobal("getComputedStyle", () => ({
    backgroundColor: "rgb(30, 30, 30)",
  }));
  return {
    source,
    copy,
    zoom,
    placeholder,
    label,
    liveZoom,
    count,
    host,
    lastPlayed,
  };
}

test("captures a fitted copy with labels and preserves the live transform", async () => {
  const {
    source,
    copy,
    zoom,
    placeholder,
    label,
    liveZoom,
    count,
    host,
    lastPlayed,
  } = setupBoard();
  const png = new Blob(["png"], { type: "image/png" });
  toCanvas.mockResolvedValueOnce({
    toBlob: (resolve: (blob: Blob) => void) => resolve(png),
  });
  expect(await boardScreenshot()).toBe(png);
  expect(source.style.transform).toBe(liveZoom);
  expect(count.remove).toHaveBeenCalledOnce();
  expect(lastPlayed.classList.remove).toHaveBeenCalledWith("last-played");
  expect(zoom.style.transform).toBe("translate(84px, -156px)");
  expect(placeholder.append).toHaveBeenCalledWith(label);
  expect(label.textContent).toBe("a");
  expect(label.style).toMatchObject({ transform: "rotate(-90deg)" });
  expect(toCanvas).toHaveBeenCalledWith(
    copy,
    expect.objectContaining({
      width: 288,
      height: 468,
      backgroundColor: "rgb(30, 30, 30)",
      style: expect.objectContaining({
        position: "relative",
        left: "0",
        top: "0",
        opacity: "1",
        visibility: "visible",
      }),
    }),
  );
  expect(copy.style).toMatchObject({ left: "0", top: "0" });
  expect(host.style).toMatchObject({ opacity: "0" });
  expect(host.remove).toHaveBeenCalledOnce();
});

test("cleans up the offscreen board if rendering fails", async () => {
  const { host } = setupBoard();
  toCanvas.mockRejectedValueOnce(new Error("Render failed"));
  await expect(boardScreenshot()).rejects.toThrow("Render failed");
  expect(host.remove).toHaveBeenCalledOnce();
});

test("rejects black or transparent images before creating a shareable PNG", async () => {
  const { host } = setupBoard(true);
  const toBlob = vi.fn();
  toCanvas.mockResolvedValueOnce({ toBlob });
  await expect(boardScreenshot()).rejects.toThrow("Board image rendered blank");
  expect(toBlob).not.toHaveBeenCalled();
  expect(host.remove).toHaveBeenCalledOnce();
  expect(
    boardImageHasContent(new Uint8ClampedArray([0, 0, 0, 0, 100, 150, 70, 0])),
  ).toBe(false);
  expect(
    boardImageHasContent(
      new Uint8ClampedArray([30, 30, 30, 255, 30, 30, 30, 255]),
    ),
  ).toBe(false);
});

test("embeds filtered pseudo-element tile artwork as real DOM children", () => {
  const tile = {
    style: { setProperty: vi.fn() },
    dataset: {},
    prepend: vi.fn(),
  };
  const normal = { position: "absolute", backgroundImage: "none" };
  const before = {
    content: '""',
    backgroundImage: 'url("https://game.example/tile.webp")',
    backgroundSize: "100% 100%",
    backgroundPosition: "0% 0%",
    backgroundRepeat: "no-repeat",
    filter: "grayscale(1) contrast(1.42)",
  };
  const layer = { style: {} };
  const suppress = { textContent: "" };
  vi.stubGlobal("getComputedStyle", (_element: unknown, pseudo?: string) =>
    pseudo ? before : normal,
  );
  vi.stubGlobal("document", {
    createElement: (tag: string) => (tag === "style" ? suppress : layer),
  });
  const board = { querySelectorAll: () => [tile], append: vi.fn() };
  materializeTileArtwork(board as unknown as HTMLElement);
  expect(tile.prepend).toHaveBeenCalledWith(layer);
  expect(layer.style).toMatchObject({
    backgroundImage: before.backgroundImage,
    filter: before.filter,
  });
  expect(tile.dataset).toMatchObject({ screenshotArtwork: "" });
  expect(tile.style.setProperty).toHaveBeenCalledWith(
    "background-image",
    "none",
    "important",
  );
  expect(suppress.textContent).toContain("content: none !important");
  expect(board.append).toHaveBeenCalledWith(suppress);
});

test("preserves ordinary tile images without applying the tile filter twice", () => {
  const tile = {
    style: { setProperty: vi.fn() },
    dataset: {},
    prepend: vi.fn(),
  };
  const normal = {
    position: "absolute",
    backgroundImage: 'url("https://game.example/c1.webp")',
    filter: "brightness(1.2)",
  };
  const layer = { style: {} };
  vi.stubGlobal("getComputedStyle", (_element: unknown, pseudo?: string) =>
    pseudo ? { content: "none", backgroundImage: "none" } : normal,
  );
  vi.stubGlobal("document", { createElement: () => layer });
  materializeTileArtwork({
    querySelectorAll: () => [tile],
    append: vi.fn(),
  } as unknown as HTMLElement);
  expect(layer.style).toMatchObject({
    backgroundImage: normal.backgroundImage,
    filter: "none",
  });
  expect(tile.dataset).not.toHaveProperty("screenshotArtwork");
});
