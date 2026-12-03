const BASE_GAME_TILE_COUNTS_BY_TYPE = [
  1, 2, 3, 2, 3, 2, 1, 2, 2, 3, 5, 3, 3, 3, 4, 8, 9, 4, 1, 4, 2, 1, 3, 1,
];

const ROAD_TILE_TYPES = [1, 2, 5, 6, 12, 13, 14, 15, 16, 17, 18, 19, 21];

function contiguousTileIdsByType(counts) {
  let nextTileId = 1;

  return counts.map((count) =>
    Array.from({ length: count }, () => nextTileId++),
  );
}

export const tileImageStyles = [
  {
    cssClass: "c1",
    inputDirectory: "src/assets/c1",
    outputBasename: "c1",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
  },
  {
    cssClass: "c2",
    inputDirectory: "src/assets/c2",
    outputBasename: "c2",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
  },
  {
    cssClass: "alchemy",
    inputDirectory: "src/assets/alchemy",
    outputBasename: "alchemy",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
  },
  {
    cssClass: "alchemy-v5",
    inputDirectory: "src/assets/alchemy-v5",
    outputBasename: "alchemy-v5",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
    individualImageTypes: ROAD_TILE_TYPES,
  },
  {
    cssClass: "steampunk",
    inputDirectory: "src/assets/steampunk",
    outputBasename: "steampunk",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
  },
  {
    cssClass: "steampunk-v3",
    inputDirectory: "src/assets/steampunk-v3",
    outputBasename: "steampunk-v3",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
    individualImageTypes: ROAD_TILE_TYPES,
    sharedImages: [
      {
        inputDirectory: "src/assets/steampunk",
        typeIds: [20],
      },
    ],
  },
  ...[
    "illuminated-manuscript",
    "stained-glass",
    "delft-blue",
    "layered-papercut",
    "alpine-woodcut",
  ].flatMap((cssClass) => {
    const inputDirectory = `src/assets/${cssClass}`;
    const variantClass = `${cssClass}-v3`;
    const tileIdsByType = contiguousTileIdsByType(
      BASE_GAME_TILE_COUNTS_BY_TYPE,
    );
    return [
      {
        cssClass,
        inputDirectory,
        outputBasename: cssClass,
        tileIdsByType,
      },
      {
        cssClass: variantClass,
        inputDirectory: `src/assets/${variantClass}`,
        outputBasename: variantClass,
        tileIdsByType,
        individualImageTypes: ROAD_TILE_TYPES,
        sharedImages: [{ inputDirectory, typeIds: [20] }],
      },
    ];
  }),
  {
    cssClass: "abstract-christmas",
    inputDirectory: "src/assets/abstract-christmas",
    outputBasename: "abstract-christmas",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
  },
  {
    cssClass: "christmas",
    inputDirectory: "src/assets/christmas",
    outputBasename: "christmas",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
    individualImageTypes: ROAD_TILE_TYPES,
    sharedImages: [
      { inputDirectory: "src/assets/abstract-christmas", typeIds: [20] },
    ],
  },
  {
    cssClass: "abstractsonne",
    inputDirectory: "src/assets/abstractsonne",
    outputBasename: "abstractsonne",
    tileIdsByType: contiguousTileIdsByType(BASE_GAME_TILE_COUNTS_BY_TYPE),
  },
];
