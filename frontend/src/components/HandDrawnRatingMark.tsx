import type { MoveRating } from "./moveRatings";
import "./HandDrawnRatingMark.css";

function HandDrawnRatingMark({
  accessibleLabel,
  className = "",
  rating,
}: {
  accessibleLabel?: string;
  className?: string;
  rating: MoveRating;
}) {
  return (
    <span
      aria-hidden={accessibleLabel ? undefined : true}
      aria-label={accessibleLabel}
      className={`hand-drawn-rating-mark ${className}`}
      role={accessibleLabel ? "img" : undefined}
    >
      <svg aria-hidden="true" viewBox="0 0 100 100">
        <path
          className="hand-drawn-rating-outline"
          d="M 68 8 C 85 12 95 29 93 49 C 92 70 78 88 58 93 C 37 97 16 85 9 65 C 2 45 9 24 27 13 C 38 7 50 5 60 7"
        />
        <path
          className="hand-drawn-rating-outline-secondary"
          d="M 75 13 C 91 23 97 43 91 62 C 85 82 67 94 47 93 C 26 92 10 77 7 57 C 4 38 14 20 31 12 C 39 8 47 7 53 9"
        />
        {rating === "terrible" && (
          <>
            <path
              className="hand-drawn-rating-symbol hand-drawn-rating-cross"
              d="M 23 20 C 35 32 53 53 79 80 M 78 19 C 65 34 43 57 21 79"
            />
            <path
              className="hand-drawn-rating-cross-secondary"
              d="M 26 19 C 41 37 58 56 80 77 M 75 22 C 59 40 42 59 23 76"
            />
          </>
        )}
        {rating === "questionable" && (
          <>
            <path
              className="hand-drawn-rating-symbol"
              d="M 32 34 C 35 20 55 17 66 27 C 76 37 70 49 59 55 C 52 59 49 63 49 68"
            />
            <path
              className="hand-drawn-rating-symbol hand-drawn-rating-dot"
              d="M 49 82 L 50 82"
            />
          </>
        )}
      </svg>
    </span>
  );
}

export default HandDrawnRatingMark;
