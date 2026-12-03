import { afterEach, expect, test, vi } from "vitest";
import {
  nativeBoardShare,
  canShareBoardImage,
  canNativeShareBoard,
} from "./nativeBoardShare";

afterEach(() => vi.unstubAllGlobals());
const image = new Blob(["board"], { type: "image/png" });
const href =
  "https://game.example/#/0/5.1/abc/1230?players=Alice,Bob&panel=settings";

function setup() {
  const share = vi.fn().mockResolvedValue(undefined);
  const canShare = vi.fn().mockReturnValue(true);
  vi.stubGlobal("navigator", { share, canShare });
  return { share, canShare };
}

test("desktop native sharing requires confirmed image-and-link support", () => {
  const { canShare } = setup();
  expect(canNativeShareBoard(href)).toBe(true);
  expect(canShare).toHaveBeenCalledWith({
    files: [expect.any(File)],
    text: href,
  });
  canShare.mockReturnValue(false);
  expect(canNativeShareBoard(href)).toBe(false);
  canShare.mockImplementation(() => {
    throw new Error("Unsupported payload");
  });
  expect(canNativeShareBoard(href)).toBe(false);
});

test("desktop keeps copy options when native sharing cannot be detected", () => {
  vi.stubGlobal("navigator", {});
  expect(canNativeShareBoard(href)).toBe(false);
  vi.stubGlobal("navigator", { share: vi.fn() });
  expect(canNativeShareBoard(href)).toBe(false);
  vi.stubGlobal("navigator", { canShare: vi.fn().mockReturnValue(true) });
  expect(canNativeShareBoard(href)).toBe(false);
});

test("shares the PNG attachment and exact address-bar URL together", async () => {
  const { share, canShare } = setup();
  expect(await nativeBoardShare(image, href)).toBe("shared");
  const payload = share.mock.calls[0][0];
  expect(payload.text).toBe(href);
  expect(payload.files).toHaveLength(1);
  expect(payload.files[0].name).toBe("carcassonne-board.png");
  expect(payload.files[0].type).toBe("image/png");
  expect(await payload.files[0].text()).toBe("board");
  expect(canShare).toHaveBeenCalledWith({ files: payload.files });
});

test("shares just the link through the native menu when images are unsupported", async () => {
  const { share, canShare } = setup();
  canShare.mockReturnValue(false);
  expect(canShareBoardImage()).toBe(false);
  expect(await nativeBoardShare(image, href)).toBe("shared");
  expect(share).toHaveBeenCalledWith({ url: href });
  vi.stubGlobal("navigator", {});
  expect(await nativeBoardShare(image, href)).toBe("unavailable");
});

test("cancelling the share sheet does not trigger the fallback", async () => {
  const { share } = setup();
  share.mockRejectedValue(new DOMException("Cancelled", "AbortError"));
  expect(await nativeBoardShare(image, href)).toBe("cancelled");
});

test("expired activation allows retrying the prepared image on another tap", async () => {
  const { share } = setup();
  share.mockRejectedValueOnce(
    new DOMException("Activation expired", "NotAllowedError"),
  );
  expect(await nativeBoardShare(image, href)).toBe("retry");
  expect(await nativeBoardShare(image, href)).toBe("shared");
});

test("reports share errors without silently substituting a clipboard copy", async () => {
  const { share } = setup();
  share.mockRejectedValue(new DOMException("Share failed", "DataError"));
  expect(await nativeBoardShare(image, href)).toBe("failed");
});

test("opens the native share menu when share exists without canShare", async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  const write = vi.fn();
  vi.stubGlobal("navigator", { share, clipboard: { write } });
  expect(await nativeBoardShare(image, href)).toBe("shared");
  expect(share).toHaveBeenCalledWith(expect.objectContaining({ text: href }));
  expect(write).not.toHaveBeenCalled();
});

test("link-only sharing calls the native menu immediately without checking image support", async () => {
  const { share, canShare } = setup();
  const pending = nativeBoardShare(null, href);
  expect(share).toHaveBeenCalledWith({ url: href });
  expect(canShare).not.toHaveBeenCalled();
  expect(await pending).toBe("shared");
});
