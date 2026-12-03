import { TILE_SIZE } from "./boardLayout";

export type ScreenshotSummary = {
  players: { score: number; color: string }[];
  turnColor: string | null;
  nextTile: { id: number; rotation: number } | null;
  artStyle: string;
};

const FOOTER_HEIGHT = 88;

/** Render a frozen DOM copy; never move the live board or change saved settings. */
export async function boardScreenshot(
  summary?: ScreenshotSummary,
): Promise<Blob> {
  const source = document.querySelector<HTMLElement>("main.board");
  if (!source) throw new Error("Board unavailable");
  const copy = source.cloneNode(true) as HTMLElement;
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  Object.assign(copy.style, {
    position: "relative",
    left: "0",
    top: "0",
    margin: "0",
    width: "600px",
    height: "600px",
    pointerEvents: "none",
  });
  const zoom = copy.querySelector<HTMLElement>(".board-zoom-layer")!;
  const rotation = copy.querySelector<HTMLElement>(".board-rotation-layer")!;
  rotation.style.transform = source.querySelector<HTMLElement>(
    ".board-rotation-layer",
  )!.style.transform;
  rotation.style.transition = "none";
  zoom.style.transform = "none";
  zoom.style.transition = "none";
  copy.querySelector(".floating-tile")?.remove();
  copy
    .querySelectorAll(".last-played")
    .forEach((tile) => tile.classList.remove("last-played"));
  copy
    .querySelectorAll("[data-placeholder-count]")
    .forEach((count) => count.remove());
  copy
    .querySelectorAll<HTMLElement>("[data-placeholder-name]")
    .forEach((placeholder) => {
      if (placeholder.querySelector("[data-placeholder-label]")) return;
      const label = document.createElement("span");
      label.textContent = placeholder.dataset.placeholderName ?? "";
      label.style.transform = `rotate(${placeholder.dataset.labelRotation ?? 0}deg)`;
      placeholder.append(label);
    });
  // Stage at normal coordinates inside an invisible parent. Parent opacity is
  // not inherited, so exporting only the child preserves its visible paint.
  // Avoid carrying huge offscreen offsets into Chrome's SVG/canvas renderer.
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.inert = true;
  Object.assign(host.style, {
    position: "fixed",
    left: "0",
    top: "0",
    opacity: "0",
    pointerEvents: "none",
  });
  host.append(copy);
  source.parentElement!.append(host);
  try {
    materializeTileArtwork(copy);
    const origin = copy.getBoundingClientRect();
    const cells = [
      ...copy.querySelectorAll<HTMLElement>(
        ".tile-container, .placeholder, .tile.placing",
      ),
    ]
      .map((cell) => cell.getBoundingClientRect())
      .filter((rect) => rect.width > 0);
    if (!cells.length) throw new Error("Board empty");
    const { left, top, width, height, pixelRatio } = screenshotFrame(
      cells,
      origin,
      summary ? FOOTER_HEIGHT : 0,
    );
    zoom.style.transform = `translate(${-left}px, ${-top + (summary ? FOOTER_HEIGHT : 0)}px)`;
    copy.style.width = `${width}px`;
    copy.style.height = `${height}px`;
    if (summary) {
      const footer = screenshotSummary(summary);
      footer.style.top = "0";
      copy.append(footer);
      materializeTileArtwork(footer);
    }
    // html-to-image deep-copies SVG trees, so inline their descendant styles.
    // This preserves drawing colours, strokes, and text without external CSS.
    copy.querySelectorAll<SVGElement>("svg *").forEach((element) => {
      const computed = getComputedStyle(element);
      for (const property of [
        "fill",
        "fill-opacity",
        "stroke",
        "stroke-width",
        "stroke-opacity",
        "stroke-linecap",
        "stroke-linejoin",
        "stroke-dasharray",
        "opacity",
        "font-family",
        "font-size",
        "font-weight",
        "text-anchor",
        "dominant-baseline",
        "filter",
        "display",
        "visibility",
      ]) {
        const value = computed.getPropertyValue(property);
        // SVG filters must refer to definitions inside the exported image.
        element.style.setProperty(
          property,
          value.replace(/url\(["']?[^)]*#([^"')]+)["']?\)/g, "url(#$1)"),
        );
      }
    });
    const { toCanvas, getFontEmbedCSS } = await import("html-to-image");
    await document.fonts.ready;
    if (summary) await rasterizeScreenshotWordmark(copy);
    // Include Manrope for SVG annotation text as well as HTML placeholder labels.
    const fontProbe = document.createElement("span");
    fontProbe.style.fontFamily = '"Manrope"';
    fontProbe.style.display = "none";
    copy.append(fontProbe);
    const fontEmbedCSS = await getFontEmbedCSS(copy, {
      preferredFontFormat: "woff2",
    });
    fontProbe.remove();
    const backgroundColor = getComputedStyle(copy).backgroundColor;
    const canvas = await toCanvas(copy, {
      width,
      height,
      pixelRatio,
      fontEmbedCSS,
      backgroundColor,
      style: {
        position: "relative",
        inset: "auto",
        left: "0",
        top: "0",
        transform: "none",
        opacity: "1",
        visibility: "visible",
      },
    });
    // Inspect a tiny downsample, not the full multi-megapixel canvas. A blank
    // image must fail here rather than look like a successful phone share.
    const sample = document.createElement("canvas");
    sample.width = 16;
    sample.height = 16;
    const context = sample.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Unable to inspect board image");
    context.drawImage(canvas, 0, 0, 16, 16);
    if (!boardImageHasContent(context.getImageData(0, 0, 16, 16).data)) {
      throw new Error("Board image rendered blank");
    }
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("Unable to render board");
    return blob;
  } finally {
    host.remove();
  }
}

type ScreenshotRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export function screenshotFrame(
  cells: readonly ScreenshotRect[],
  origin: { left: number; top: number },
  footerHeight = 0,
) {
  if (!cells.length) throw new Error("Board empty");
  const padding = 24;
  const left = Math.min(...cells.map((r) => r.left)) - origin.left - padding;
  const top = Math.min(...cells.map((r) => r.top)) - origin.top - padding;
  const boardWidth = Math.ceil(
    Math.max(...cells.map((r) => r.right)) - origin.left - left + padding,
  );
  const width = Math.max(footerHeight ? 700 : 0, boardWidth);
  const height =
    Math.ceil(
      Math.max(...cells.map((r) => r.bottom)) - origin.top - top + padding,
    ) + footerHeight;
  return {
    left: left - (width - boardWidth) / 2,
    top,
    width,
    height,
    pixelRatio: Math.min(100 / TILE_SIZE, 2400 / Math.max(width, height)),
  };
}

/** Coloured scores for the left side of the screenshot footer. */
export function screenshotScores(summary: ScreenshotSummary): HTMLElement {
  const scores = document.createElement("section");
  Object.assign(scores.style, {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-start",
    flexShrink: "0",
    gap: "12px",
    whiteSpace: "nowrap",
    backgroundColor: "var(--main-bg-color)",
    color: "var(--main-text-color)",
    fontFamily: '"Manrope", sans-serif',
    fontSize: "28px",
    fontWeight: "800",
  });
  summary.players.forEach((player, index) => {
    if (index) scores.append(document.createTextNode(" - "));
    const score = document.createElement("span");
    score.textContent = String(player.score);
    score.style.color = `var(--${player.color}-player-color, ${player.color})`;
    scores.append(score);
  });
  return scores;
}

/** One top bar: brand left, scores centre, active-player tile right. */
export function screenshotSummary(summary: ScreenshotSummary): HTMLElement {
  const footer = document.createElement("section");
  Object.assign(footer.style, {
    position: "absolute",
    left: "0",
    width: "100%",
    height: `${FOOTER_HEIGHT}px`,
    padding: "8px 24px",
    boxSizing: "border-box",
    backgroundColor: "var(--main-bg-color)",
    color: "var(--main-text-color)",
    display: "grid",
    gridTemplateColumns: "1fr auto 1fr",
    alignItems: "center",
    gap: "20px",
    fontFamily: '"Manrope", sans-serif',
  });
  const next = document.createElement("section");
  Object.assign(next.style, {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: "20px",
    flexShrink: "0",
    justifySelf: "end",
    padding: "6px 6px 6px 12px",
    borderRadius: "6px",
    backgroundColor: summary.turnColor
      ? `var(--${summary.turnColor}-player-color, ${summary.turnColor})`
      : "var(--subtle-bg)",
  });
  const turn = document.createElement("div");
  turn.textContent = summary.turnColor ? "Your turn " : "Game over";
  Object.assign(turn.style, {
    fontSize: "20px",
    fontWeight: "700",
    letterSpacing: "0.4px",
    whiteSpace: "nowrap",
    flexShrink: "0",
    // The player palette is light in dark mode and dark in light mode.
    // Use the neutral page background colour for contrasting label text.
    color: summary.turnColor
      ? "var(--main-bg-color)"
      : "var(--main-text-color)",
  });
  next.append(turn);
  if (summary.nextTile) {
    const tile = document.createElement("div");
    tile.className = `tile tile${summary.nextTile.id} ${summary.artStyle}`;
    tile.dataset.screenshotNextTile = "";
    Object.assign(tile.style, {
      position: "relative",
      width: "60px",
      height: "60px",
      flexShrink: "0",
      margin: "0",
      boxSizing: "border-box",
      border: "none",
      overflow: "hidden",
      transform: `rotate(${summary.nextTile.rotation * 90}deg)`,
    });
    next.append(tile);
  }
  footer.append(screenshotBrand(), screenshotScores(summary), next);
  return footer;
}

/** Larger page branding fits within the existing screenshot bar height. */
export function screenshotBrand(): HTMLElement {
  const brand = document.createElement("section");
  brand.className = "app-brand";
  Object.assign(brand.style, {
    justifySelf: "start",
    whiteSpace: "nowrap",
    gap: "2px",
  });
  const logo = document.createElement("img");
  logo.src = "/icons/icon-192.png";
  logo.alt = "Carcassonne Lab";
  Object.assign(logo.style, {
    width: "68px",
    height: "68px",
    flexShrink: "0",
    transform: "none",
  });
  const wordmark = document.createElement("div");
  Object.assign(wordmark.style, {
    display: "flex",
    alignItems: "baseline",
    gap: "0",
    whiteSpace: "nowrap",
  });
  const name = document.createElement("strong");
  name.textContent = "Carcassonne";
  name.style.fontSize = "18px";
  const lab = document.createElement("span");
  lab.textContent = "Lab";
  lab.style.fontSize = "18px";
  lab.style.marginLeft = "0";
  wordmark.append(name, lab);
  brand.append(logo, wordmark);
  return brand;
}

/** Paint both words together so the SVG export cannot alter their spacing. */
export async function rasterizeScreenshotWordmark(board: HTMLElement) {
  const wordmark = board.querySelector<HTMLElement>(".app-brand > div");
  if (!wordmark) return;
  const name = wordmark.querySelector<HTMLElement>("strong")!;
  const lab = wordmark.querySelector<HTMLElement>("span")!;
  const nameStyle = getComputedStyle(name);
  const labStyle = getComputedStyle(lab);
  const nameFont = `${nameStyle.fontWeight} ${nameStyle.fontSize} ${nameStyle.fontFamily}`;
  const labFont = `${labStyle.fontWeight} ${labStyle.fontSize} ${labStyle.fontFamily}`;
  await Promise.all([
    document.fonts.load(nameFont),
    document.fonts.load(labFont),
  ]);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to render screenshot title");
  context.font = nameFont;
  const nameMetrics = context.measureText("Carcassonne");
  const labX =
    Math.ceil(Math.max(nameMetrics.width, nameMetrics.actualBoundingBoxRight)) +
    6;
  context.font = labFont;
  const labMetrics = context.measureText("Lab");
  const width =
    labX +
    Math.ceil(Math.max(labMetrics.width, labMetrics.actualBoundingBoxRight)) +
    2;
  canvas.width = width * 2;
  canvas.height = 56;
  context.scale(2, 2);
  context.font = nameFont;
  context.fillStyle = nameStyle.color;
  context.fillText("Carcassonne", 0, 20);
  context.font = labFont;
  context.fillStyle = labStyle.color;
  context.fillText("Lab", labX, 20);
  const image = document.createElement("img");
  image.src = canvas.toDataURL("image/png");
  image.alt = "Carcassonne Lab";
  Object.assign(image.style, {
    width: `${width}px`,
    height: "28px",
    display: "block",
    transform: "none",
    filter: "none",
  });
  wordmark.replaceChildren(image);
}

/** A board always has visible colour variation, even at the starting tile. */
export function boardImageHasContent(pixels: Uint8ClampedArray): boolean {
  let first: number | undefined;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    if (first === undefined) first = i;
    else if (
      Math.abs(pixels[i] - pixels[first]) > 3 ||
      Math.abs(pixels[i + 1] - pixels[first + 1]) > 3 ||
      Math.abs(pixels[i + 2] - pixels[first + 2]) > 3
    )
      return true;
  }
  return false;
}

/** Pseudo-element CSS is copied by html-to-image, but its image URLs are not
 * embedded. Put artwork in real children so Chromium can load it inside SVG. */
export function materializeTileArtwork(board: HTMLElement) {
  const suppress = document.createElement("style");
  suppress.textContent =
    "[data-screenshot-artwork]::before { content: none !important; }";
  board
    .querySelectorAll<HTMLElement>(".tile:not(.meeple-position-reference)")
    .forEach((tile) => {
      const normal = getComputedStyle(tile);
      const before = getComputedStyle(tile, "::before");
      const pseudoArtwork =
        before.content !== "none" &&
        before.content !== "normal" &&
        before.backgroundImage !== "none";
      const artwork = pseudoArtwork ? before : normal;
      if (!artwork.backgroundImage || artwork.backgroundImage === "none")
        return;
      const layer = document.createElement("span");
      Object.assign(layer.style, {
        position: "absolute",
        // Slight bleed into the next tile's thick border avoids raster seams
        // where fractional output scaling meets the artwork's outer edge.
        inset: "screenshotNextTile" in tile.dataset ? "-1px" : "0",
        pointerEvents: "none",
        borderRadius: "inherit",
        backgroundImage: artwork.backgroundImage,
        backgroundSize: artwork.backgroundSize,
        backgroundPosition: artwork.backgroundPosition,
        backgroundRepeat: artwork.backgroundRepeat,
        filter: pseudoArtwork ? artwork.filter : "none",
      });
      if (normal.position === "static") tile.style.position = "relative";
      // The root tile's filter and border remain in place; only move the image.
      tile.style.setProperty("background-image", "none", "important");
      if (pseudoArtwork) tile.dataset.screenshotArtwork = "";
      tile.prepend(layer);
    });
  board.append(suppress);
}
