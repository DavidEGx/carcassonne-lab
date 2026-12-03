import { afterEach, describe, expect, test, vi } from "vitest";
import {
  loadPlayerSuggestionsDebounced,
  PLAYER_SUGGESTIONS_DEBOUNCE_MS,
} from "./playerSuggestions";

describe("loadPlayerSuggestionsDebounced", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("skips empty prefixes and clears existing suggestions", () => {
    const loadSuggestions = vi.fn();
    const onSuggestions = vi.fn();

    loadPlayerSuggestionsDebounced("   ", onSuggestions, loadSuggestions);

    expect(loadSuggestions).not.toHaveBeenCalled();
    expect(onSuggestions).toHaveBeenCalledWith([]);
  });

  test("waits before loading suggestions", async () => {
    vi.useFakeTimers();
    const suggestions = [{ id: "player-1", name: "Alice" }];
    const loadSuggestions = vi.fn().mockResolvedValue(suggestions);
    const onSuggestions = vi.fn();

    loadPlayerSuggestionsDebounced("  ali ", onSuggestions, loadSuggestions);
    await vi.advanceTimersByTimeAsync(PLAYER_SUGGESTIONS_DEBOUNCE_MS - 1);
    expect(loadSuggestions).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(loadSuggestions).toHaveBeenCalledOnce();
    expect(loadSuggestions).toHaveBeenCalledWith(
      "ali",
      expect.any(AbortSignal),
    );
    expect(onSuggestions).toHaveBeenCalledWith(suggestions);
  });

  test("cancels scheduled and in-flight requests", async () => {
    vi.useFakeTimers();
    const onSuggestions = vi.fn();
    const scheduledLoader = vi.fn();
    const cancelScheduled = loadPlayerSuggestionsDebounced(
      "alice",
      onSuggestions,
      scheduledLoader,
    );

    cancelScheduled();
    await vi.advanceTimersByTimeAsync(PLAYER_SUGGESTIONS_DEBOUNCE_MS);
    expect(scheduledLoader).not.toHaveBeenCalled();

    let resolveRequest!: (suggestions: { id: string; name: string }[]) => void;
    let requestSignal: AbortSignal | undefined;
    const inFlightLoader = vi.fn((_prefix, signal: AbortSignal) => {
      requestSignal = signal;
      return new Promise<{ id: string; name: string }[]>((resolve) => {
        resolveRequest = resolve;
      });
    });
    const cancelInFlight = loadPlayerSuggestionsDebounced(
      "alice",
      onSuggestions,
      inFlightLoader,
    );
    await vi.advanceTimersByTimeAsync(PLAYER_SUGGESTIONS_DEBOUNCE_MS);

    cancelInFlight();
    expect(requestSignal?.aborted).toBe(true);
    resolveRequest([{ id: "player-1", name: "Alice" }]);
    await Promise.resolve();
    expect(onSuggestions).not.toHaveBeenCalled();
  });
});
