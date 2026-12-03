import type { CatalogPlayerSuggestion } from "@carcassonne-lab/shared";
import { listPlayerSuggestions } from "../../api/catalogApi";

export const PLAYER_SUGGESTIONS_DEBOUNCE_MS = 200;

type SuggestionsLoader = (
  prefix: string,
  signal: AbortSignal,
) => Promise<CatalogPlayerSuggestion[]>;

export function loadPlayerSuggestionsDebounced(
  prefix: string,
  onSuggestions: (suggestions: CatalogPlayerSuggestion[]) => void,
  loadSuggestions: SuggestionsLoader = listPlayerSuggestions,
) {
  const normalizedPrefix = prefix.trim();
  if (!normalizedPrefix) {
    onSuggestions([]);
    return () => undefined;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => {
    void loadSuggestions(normalizedPrefix, controller.signal)
      .then((suggestions) => {
        if (!controller.signal.aborted) onSuggestions(suggestions);
      })
      .catch(() => {
        if (!controller.signal.aborted) onSuggestions([]);
      });
  }, PLAYER_SUGGESTIONS_DEBOUNCE_MS);

  return () => {
    clearTimeout(timeout);
    controller.abort();
  };
}
