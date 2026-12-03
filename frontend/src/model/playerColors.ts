export const PLAYER_COLORS = [
  "red",
  "blue",
  "green",
  "yellow",
  "black",
] as const;

export const PLAYER_OUTFITS = [
  { id: "white", label: "White" },
  { id: "es", label: "Spain" },
] as const;
export type PlayerOutfit = (typeof PLAYER_OUTFITS)[number]["id"];

export function parsePlayerColor(code: string) {
  const separator = code.indexOf(".");
  if (separator === -1) return { color: code, outfit: undefined };

  const color = code.slice(0, separator);
  const suffix = code.slice(separator + 1);
  const outfit = PLAYER_OUTFITS.find(({ id }) => id === suffix)?.id;
  return { color, outfit };
}

export function formatPlayerColor(color: string, outfit?: PlayerOutfit) {
  return outfit ? `${color}.${outfit}` : color;
}

export function resolvePlayerColors(count: number, colors: string[]) {
  const suppliedColors = Array.from({ length: count }, (_, idx) =>
    colors[idx]?.trim(),
  );
  const usedColors = suppliedColors.map(
    (code) => code && parsePlayerColor(code).color,
  );
  const availableColors = PLAYER_COLORS.filter(
    (color) => !usedColors.includes(color),
  );

  return suppliedColors.map(
    (color) => color || availableColors.shift() || PLAYER_COLORS[0],
  );
}
