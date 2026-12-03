import Player from "./Player";

/**
 * Represents a meeple.
 *
 * Each meeple has an id and belogns to a player.
 */
class Meeple {
  id: number;
  player: Player;

  /**
   * Initalizes a meeple.
   *
   * @param id Meeple id unique for each player.
   * @param player Player this meeple belongs to.
   */
  constructor(id: number, player: Player) {
    this.id = id;
    this.player = player;
  }
}

export default Meeple;
