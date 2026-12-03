import { memo, useState, useEffect, useRef } from "react";
import type { PlayerOutfit } from "../../model/playerColors";
import MeepleOutfit from "../MeepleOutfit";

const Meeple = ({
  position,
  type,
  color,
  outfit,
  scored,
}: {
  position: number;
  type: string;
  color: string;
  outfit?: PlayerOutfit;
  scored: boolean;
}) => {
  const [transitionClass, setTransitionClass] = useState("");
  const [appearance, setAppearance] = useState(
    position && !scored ? { position, type, color, outfit } : null,
  );
  const hadPlacedMeeple = useRef(Boolean(position));

  useEffect(() => {
    const meepleWasAlreadyPlaced = hadPlacedMeeple.current;
    hadPlacedMeeple.current = Boolean(position);

    if (scored) {
      let animationFrame: number | undefined;
      let secondAnimationFrame: number | undefined;

      const removeMeeple = () => {
        setAppearance(null);
        setTransitionClass("exiting gone");
      };

      let timer: ReturnType<typeof setTimeout>;
      if (meepleWasAlreadyPlaced) {
        setTransitionClass("exiting");
        timer = setTimeout(removeMeeple, 300);
      } else {
        // Automatic scoring can take a newly placed meeple straight from
        // absent to scored. Paint it once before starting its exit animation.
        setAppearance({ position, type, color, outfit });
        setTransitionClass("active");
        animationFrame = requestAnimationFrame(() => {
          secondAnimationFrame = requestAnimationFrame(() => {
            setTransitionClass("exiting");
            timer = setTimeout(removeMeeple, 300);
          });
        });
      }

      return () => {
        if (animationFrame !== undefined) cancelAnimationFrame(animationFrame);
        if (secondAnimationFrame !== undefined) {
          cancelAnimationFrame(secondAnimationFrame);
        }
        clearTimeout(timer);
      };
    } else {
      setAppearance(position ? { position, type, color, outfit } : null);
      setTransitionClass("active");
    }
  }, [position, type, color, outfit, scored]);

  return (
    <>
      {appearance && (
        <div
          className={`meeple meeple${appearance.position} ${appearance.type} ${appearance.color} ${transitionClass}`}
        >
          <MeepleOutfit outfit={appearance.outfit} />
        </div>
      )}
    </>
  );
};

export default memo(Meeple);
