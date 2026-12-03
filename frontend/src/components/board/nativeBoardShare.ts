export type BoardShareResult =
  "shared" | "cancelled" | "retry" | "unavailable" | "failed";

/** Desktop uses the native button only when image-and-link sharing is confirmed. */
export function canNativeShareBoard(href: string): boolean {
  if (
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function"
  )
    return false;
  try {
    return navigator.canShare({
      files: [new File([], "carcassonne-board.png", { type: "image/png" })],
      text: href,
    });
  } catch {
    return false;
  }
}

/** Send the board as an attachment and the exact browser URL as its message. */
export async function nativeBoardShare(
  image: Blob | null,
  href: string,
): Promise<BoardShareResult> {
  if (typeof navigator.share !== "function") return "unavailable";
  const files = image
    ? [new File([image], "carcassonne-board.png", { type: "image/png" })]
    : [];
  try {
    // Some browsers expose share() without canShare(). Let them try the actual
    // share instead of treating the absent capability check as a failure.
    const withImage =
      files.length > 0 &&
      (typeof navigator.canShare !== "function" ||
        navigator.canShare({ files }));
    await navigator.share(withImage ? { files, text: href } : { url: href });
    return "shared";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      return "cancelled";
    // Rendering can outlast the browser's activation window. Another tap can
    // share the prepared file immediately, without rendering again.
    if (error instanceof DOMException && error.name === "NotAllowedError")
      return "retry";
    return "failed";
  }
}

/** Check file support before spending time rendering; link shares stay in the tap. */
export function canShareBoardImage(): boolean {
  if (typeof navigator.canShare !== "function") return true;
  try {
    return navigator.canShare({
      files: [new File([], "carcassonne-board.png", { type: "image/png" })],
    });
  } catch {
    return false;
  }
}
