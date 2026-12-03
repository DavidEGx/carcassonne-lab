const SCORE_DIFFERENCE_SCALE = 30;

export function getRealizedScoreShare(
  realizedScore: number,
  totalScore: number,
) {
  if (totalScore <= 0) return 100;

  return Math.min(100, Math.max(0, (realizedScore / totalScore) * 100));
}

export function getScoreBalance(firstScore: number, secondScore: number) {
  const difference = firstScore - secondScore;
  const firstShare =
    difference === 0
      ? 50
      : 50 +
        (50 * difference) / (Math.abs(difference) + SCORE_DIFFERENCE_SCALE);

  return {
    difference,
    firstShare,
    markerPosition: Math.min(94, Math.max(6, firstShare)),
  };
}
