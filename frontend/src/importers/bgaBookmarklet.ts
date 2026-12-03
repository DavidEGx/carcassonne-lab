import { CURRENT_GAME_VERSION } from "../model/GameCodec";
import { ALPHABET, BASE64_ALPHABET, TILE_TYPE_BASE } from "../model/constants";
import TileFactory from "../model/Tile/TileFactory";

const DEFAULT_APP_URL = "/";
const STARTING_TILE_TYPE = 15;

export function createBgaBookmarkletScript(appUrl = DEFAULT_APP_URL) {
  return `(async () => {
  const ALPHABET = ${JSON.stringify(ALPHABET.join(""))}.split("");
  const BASE64_ALPHABET = ${JSON.stringify(BASE64_ALPHABET)};
  const TILE_TYPE_BASE = ${TILE_TYPE_BASE};
  const VERSION = ${CURRENT_GAME_VERSION};
  const STARTING_TILE_TYPE = ${STARTING_TILE_TYPE};
  const TILE_TYPES_BY_ID = ${JSON.stringify(TileFactory.getAll().map((tile) => tile.type))};
  const APP_URL = ${JSON.stringify(appUrl)};
  const COLORMAP = {
    "000000": "black",
    "0000ff": "blue",
    "008000": "green",
    ff0000: "red",
    ffa500: "yellow",
  };

  let gameLogs = window.g_gamelogs;
  let archivePlayers = [];
  if (!Array.isArray(gameLogs)) {
    const tableId = new URLSearchParams(window.location.search).get("table");
    if (!tableId) {
      window.alert(
        "Open a completed BGA game or replay before selecting Review in Lab.",
      );
      return;
    }

    const tokenMatch = document.documentElement?.innerHTML.match(
      /requestToken["']?\\s*:\\s*["']([^"']+)/,
    );
    const headers = { "X-Requested-With": "XMLHttpRequest" };
    if (tokenMatch) headers["X-Request-Token"] = tokenMatch[1];

    const fetchJson = async (path) => {
      const response = await fetch(path, {
        credentials: "same-origin",
        headers,
      });
      if (!response.ok) {
        throw new Error(\`BGA returned HTTP \${response.status}\`);
      }
      return response.json();
    };
    const logsPath =
      "/archive/archive/logs.html?table=" +
      encodeURIComponent(tableId) +
      "&translated=true";

    try {
      let response = await fetchJson(logsPath);
      if (
        String(response.status) === "0" &&
        typeof response.error === "string" &&
        response.error.includes("Cannot find gamenotifs log file")
      ) {
        await fetchJson(
          "/gamereview/gamereview/requestTableArchive.html?table=" +
            encodeURIComponent(tableId),
        );
        response = await fetchJson(logsPath);
      }

      if (String(response.status) === "0") {
        throw new Error(
          response.error || response.data?.error || "BGA rejected the request",
        );
      }
      if (!Array.isArray(response.data?.logs)) {
        throw new Error("BGA did not return replay logs");
      }
      gameLogs = response.data.logs;
      archivePlayers = Array.isArray(response.data.players) ? response.data.players : [];
    } catch (error) {
      window.alert(
        "Could not load this BGA replay: " +
          (error instanceof Error ? error.message : String(error)),
      );
      return;
    }
  }

  const encodeTileTypes = (tileTypes) => {
    let numberB10 = BigInt(0);
    for (const tileType of tileTypes) {
      numberB10 = numberB10 * BigInt(TILE_TYPE_BASE) + BigInt(tileType - 1);
    }

    let numberB8 = numberB10.toString(8);
    if (numberB8.length % 2) {
      numberB8 = "0" + numberB8;
    }

    let numberB64 = "";
    for (let i = 0; i < numberB8.length; i += 2) {
      const idx = parseInt(numberB8.substring(i, i + 2), 8);
      numberB64 += BASE64_ALPHABET[idx];
    }

    return numberB64;
  };
  const encodeMovement = (movement) => {
    const row = ALPHABET[Math.abs(movement.row)];
    const col = ALPHABET[Math.abs(movement.col)];
    let rotation = movement.rotation;

    if (movement.col < 0) {
      rotation += 16;
    }
    if (movement.row < 0) {
      rotation += 32;
    }

    const rotationCoded = ALPHABET[rotation];
    return \`\${col}\${row}\${rotationCoded}\${movement.meeplePosition}\`;
  };
  const events = gameLogs
    .flatMap((line) => line.data)
    .filter((move) => ["playTile", "playPartisan", "cantPlay"].includes(move.type));
  const stackTypes = [STARTING_TILE_TYPE];
  const encodedMovements = [];
  const discardPositions = [];
  const playerIds = [];
  const playerNames = [];

  for (const event of events) {
    const movement = event.args;
    if (event.type === "cantPlay") {
      const tileId = Number(movement.tile_id ?? movement.id);
      const tileType = TILE_TYPES_BY_ID[tileId - 1];
      if (!Number.isInteger(tileId) || !tileType) {
        throw new Error(\`Unknown discarded tile id: \${tileId}\`);
      }
      stackTypes.push(tileType);
      discardPositions.push(encodedMovements.length);
      continue;
    }
    if (event.type === "playPartisan") {
      encodedMovements[encodedMovements.length - 1].meeplePosition = parseInt(movement.pos);
      continue;
    }

    const playerId = String(movement.player_id);
    if (!playerIds.includes(playerId)) {
      playerIds.push(playerId);
      playerNames.push(movement.player_name);
    }

    stackTypes.push(parseInt(movement.type));
    encodedMovements.push({
      col: parseInt(movement.x),
      row: parseInt(movement.y),
      rotation: parseInt(movement.ori) - 1,
      meeplePosition: 0,
    });
  }

  const colors = playerIds.map((playerId) => {
    const archivePlayer = archivePlayers.find(
      (player) => player && String(player.id) === playerId,
    );
    const archiveColor = String(archivePlayer?.color || "")
      .trim()
      .replace(/^#/, "")
      .toLowerCase();
    if (COLORMAP[archiveColor]) return COLORMAP[archiveColor];

    const meeple = document.querySelector(\`#player_board_\${playerId} .partisan\`);
    if (meeple) {
      for (const color of Object.keys(COLORMAP)) {
        if (meeple.classList.contains(\`partisan_\${color}\`)) {
          return COLORMAP[color];
        }
      }
    }

    for (const line of gameLogs) {
      for (const event of line.data || []) {
        const result = event.args?.args?.result;
        if (event.type !== "gameStateChange" || !Array.isArray(result)) continue;

        const player = result.find(
          (candidate) => String(candidate.player ?? candidate.id) === playerId,
        );
        const color = String(player?.color || "")
          .trim()
          .replace(/^#/, "")
          .toLowerCase();
        if (COLORMAP[color]) return COLORMAP[color];
      }
    }
    return "";
  });

  const position = [0, ...discardPositions].join(".");
  const path = \`\${VERSION}/\${position}/\${encodeTileTypes(stackTypes)}/\${encodedMovements
    .map(encodeMovement)
    .join("")}\`;
  const players = playerNames.map(encodeURIComponent).join(",");
  const encodedColors = colors.map(encodeURIComponent).join(",");
  window.location.href = \`\${APP_URL}#/\${path}?players=\${players}&colors=\${encodedColors}\`;
})()`;
}

export function createBgaBookmarkletUrl(appUrl = DEFAULT_APP_URL) {
  return `javascript:${createBgaBookmarkletScript(appUrl)}`;
}
