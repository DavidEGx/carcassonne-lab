import { useSyncExternalStore } from "react";
import {
  createMoveShortcutLabelStore,
  type KeyboardLayoutApi,
} from "../components/moveShortcutLabels";

const store = createMoveShortcutLabelStore(() => ({
  keyboard: (navigator as Navigator & { keyboard?: KeyboardLayoutApi })
    .keyboard,
  document,
  window,
}));

export default function useMoveShortcutLabels() {
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
}
