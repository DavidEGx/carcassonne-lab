/** Manually calibrated base-game weights, before the additive shield bonus. */
export const tileLuckWeights = [
  { label: "Cloisters", types: [20], points: 2 },
  { label: "Cloister + road", types: [21], points: 3.5 },
  { label: "City cap + crossroads", types: [14], points: 3.3 },
  { label: "All other city caps", types: [9, 10, 11, 12, 13, 15], points: 3 },
  {
    label: "Corner city (with or without road)",
    types: [3, 4, 5, 6],
    points: 1.8,
  },
  { label: "Three-sided city", types: [23, 24], points: 1.5 },
  { label: "Three-sided city + road", types: [1, 2], points: 2.3 },
  { label: "Crossroads", types: [18, 19], points: 2.2 },
  { label: "Straight road", types: [16], points: 1 },
  { label: "Curved road", types: [17], points: 1.4 },
  { label: "City across opposite edges", types: [7, 8], points: 1.5 },
  { label: "Full city", types: [22], points: 0.3 },
] as const;

export const TILE_SHIELD_BONUS = 0.5;

const baseWeightByType = new Map<number, number>(
  tileLuckWeights.flatMap((rule) =>
    rule.types.map((type) => [type, rule.points] as const),
  ),
);

export function getTileLuckWeight(type: number, shield: boolean): number {
  const points = baseWeightByType.get(type);
  if (points === undefined)
    throw new Error(`No luck weight for tile type ${type}`);
  return points + (shield ? TILE_SHIELD_BONUS : 0);
}
