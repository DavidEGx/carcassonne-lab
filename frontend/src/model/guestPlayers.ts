export const GUEST_PLAYER_NAMES = [
  "JohnDoe",
  "JaneDoe",
  "JoeBloggs",
  "JaneBloggs",
  "FulanoDeTal",
  "MenganaDeTal",
  "JuanPerez",
  "MariaPerez",
  "JeanDupont",
  "MarieDupont",
  "MaxMustermann",
  "ErikaMustermann",
  "MarioRossi",
  "MariaRossi",
  "JoaoSilva",
  "AnaSilva",
  "JanJansen",
  "ElsJansen",
  "JanKowalski",
  "AnnaKowalska",
  "JanNovak",
  "EvaNovak",
  "IvanIvanov",
  "AnnaIvanova",
  "IonPopescu",
  "AnaPopescu",
  "JankoHorvat",
  "AnaHorvat",
  "OlaNordmann",
  "KariNordmann",
  "SvenSvensson",
  "AnnaSvensson",
] as const;

function randomIndex(length: number, random: () => number) {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)));
}

export function chooseGuestPlayerNames(random: () => number = Math.random) {
  const firstIndex = randomIndex(GUEST_PLAYER_NAMES.length, random);
  let secondIndex = randomIndex(GUEST_PLAYER_NAMES.length - 1, random);

  // Choose from the remaining names without retrying indefinitely when a
  // deterministic or mocked random source returns the same value repeatedly.
  if (secondIndex >= firstIndex) secondIndex += 1;

  return [
    GUEST_PLAYER_NAMES[firstIndex],
    GUEST_PLAYER_NAMES[secondIndex],
  ] as const;
}

export function newGamePlayerSearch(
  playerNames: readonly [string, string],
  playerColors: readonly [string, string],
  currentSearch = "",
) {
  const params = new URLSearchParams(currentSearch);
  params.set("players", playerNames.join(","));
  params.set("colors", playerColors.join(","));
  return `?${params.toString()}`;
}
