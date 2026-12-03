import type { PlayerDocument } from "../model/GameDocument";
import {
  formatPlayerColor,
  parsePlayerColor,
  PLAYER_COLORS,
} from "../model/playerColors";

export { PLAYER_COLORS };

export type PlayerColor = (typeof PLAYER_COLORS)[number];

export const PLAYER_NAME_MAX_LENGTH = 24;

export function playerNameError(name: string) {
  const trimmedName = name.trim();

  if (!trimmedName) return "Enter a player name";
  if (trimmedName.includes(",")) return "Player names cannot contain commas";
  if (trimmedName.length > PLAYER_NAME_MAX_LENGTH) {
    return `Use ${PLAYER_NAME_MAX_LENGTH} characters or fewer`;
  }

  return null;
}

export function updatePlayerSearchParams({
  color,
  index,
  name,
  players,
  searchParams,
}: {
  color: string;
  index: number;
  name: string;
  players: PlayerDocument[];
  searchParams: URLSearchParams;
}) {
  const error = playerNameError(name);
  if (error) throw new Error(error);
  const { color: baseColor, outfit } = parsePlayerColor(color);
  if (
    !PLAYER_COLORS.includes(baseColor as PlayerColor) ||
    color !== formatPlayerColor(baseColor, outfit)
  ) {
    throw new Error("Choose a valid player color");
  }
  if (!players[index]) throw new Error("Player not found");
  if (
    players.some(
      (player, playerIndex) =>
        playerIndex !== index &&
        parsePlayerColor(player.color).color === baseColor,
    )
  ) {
    throw new Error("That color is already in use");
  }

  const updatedPlayers = players.map((player, playerIndex) =>
    playerIndex === index ? { name: name.trim(), color } : player,
  );
  const nextParams = new URLSearchParams(searchParams);

  nextParams.set(
    "players",
    updatedPlayers.map((player) => player.name).join(","),
  );
  nextParams.set(
    "colors",
    updatedPlayers.map((player) => player.color).join(","),
  );

  return nextParams;
}
