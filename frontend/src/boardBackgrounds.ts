const patterns = [
  ["Tileable wood", "tileable_wood_texture.png"],
  ["Retina wood", "retina_wood.png"],
  ["Purty wood", "purty_wood.png"],
  ["Cork board", "cork-board.png"],
  ["Grey wash wall", "grey_wash_wall.png"],
  ["Denim", "denim.png"],
  ["Texture 2", "tex2res4.png"],
  ["Low contrast linen", "low_contrast_linen.png"],
  ["Moroccan flower dark", "moroccan-flower-dark.png"],
  ["Dark embroidery", "dark_embroidery.png"],
  ["Congruent outline", "congruent_outline.png"],
  ["Connectwork", "connectwork.png"],
  ["Dark triangles", "dark-triangles.png"],
  ["Woven", "woven.png"],
  ["Dark grey terrazzo", "dark-grey-terrazzo.png"],
  ["Webb dark", "webb-dark.png"],
  ["Double bubble dark", "double-bubble-dark.webp"],
] as const;

const assets = import.meta.glob<string>("./assets/backgrounds/*.{png,webp}", {
  eager: true,
  import: "default",
  query: "?url&no-inline",
});

export const retinaWoodBackground =
  assets["./assets/backgrounds/retina_wood.png"];
export const greyWashWallBackground =
  assets["./assets/backgrounds/grey_wash_wall.png"];
export const denimBackground = assets["./assets/backgrounds/denim.png"];

export const boardBackgrounds = patterns.map(([name, file]) => ({
  file,
  name,
  src: assets[`./assets/backgrounds/${file}`],
}));

export function restoreBoardBackground(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  if (value === "" || value.startsWith("data:image/")) return value;

  // Older releases stored Vite's generated asset URL for the selected pattern.
  const filename = value.slice(value.lastIndexOf("/") + 1);
  const originalFilename = filename.replace(/-[\w-]{8}(?=\.(png|webp)$)/, "");
  const background = boardBackgrounds.find(
    ({ file, src }) =>
      src === value || file === filename || file === originalFilename,
  );
  return background?.src ?? fallback;
}
