export const CACHE_OPTIONAL_ASSETS_MESSAGE = "CACHE_OPTIONAL_ASSETS";

const VISIBLE_ASSETS_READY_EVENT = "carcassonne:visible-assets-ready";
const VISIBLE_ASSETS_READY_DATASET_KEY = "visibleAssetsReady";

export function signalVisibleAssetsReady() {
  if (
    document.documentElement.dataset[VISIBLE_ASSETS_READY_DATASET_KEY] ===
    "true"
  ) {
    return;
  }

  document.documentElement.dataset[VISIBLE_ASSETS_READY_DATASET_KEY] = "true";
  window.dispatchEvent(new Event(VISIBLE_ASSETS_READY_EVENT));
}

export function waitForVisibleAssetsReady() {
  if (
    document.documentElement.dataset[VISIBLE_ASSETS_READY_DATASET_KEY] ===
    "true"
  ) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    window.addEventListener(VISIBLE_ASSETS_READY_EVENT, () => resolve(), {
      once: true,
    });
  });
}
