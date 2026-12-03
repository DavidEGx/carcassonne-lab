import type { PlayerOutfit } from "../model/playerColors";

export default function MeepleOutfit({ outfit }: { outfit?: PlayerOutfit }) {
  return outfit ? (
    <span className="meeple-outfit" data-outfit={outfit} aria-hidden="true" />
  ) : null;
}
