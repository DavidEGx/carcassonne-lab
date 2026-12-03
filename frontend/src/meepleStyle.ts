const LARGE_STYLE_SUFFIX = "-large";
const WOODEN_STYLE = /^(carved-wood|turned-pawn|fat-pawn|abstractsonne|classic|classic-stocky)(?:-(outlined|contrast))?$/;

const classicFamily = {
  style: "classic",
  xlStyle: "classic-stocky",
  label: "Classic",
} as const;

export const meepleStyleFamilies = [
  {
    style: "abstractsonne",
    xlStyle: "abstractsonne-large",
    label: "Abstractssonne",
  },
  { style: "carved-wood", xlStyle: "carved-wood-large", label: "Carved Wood" },
  classicFamily,
  { style: "turned-pawn", xlStyle: "fat-pawn", label: "Turned Pawn" },
] as const;

export type MeepleStyleSelection = {
  family: (typeof meepleStyleFamilies)[number];
  xl: boolean;
  finish?: "outlined" | "contrast";
};

function splitMeepleStyle(style: string) {
  const large = style.endsWith(LARGE_STYLE_SUFFIX);
  const baseStyle = large ? style.slice(0, -LARGE_STYLE_SUFFIX.length) : style;
  const [, family, finish] = WOODEN_STYLE.exec(baseStyle) ?? [];
  return { baseStyle, family, finish, large };
}

export function getMeepleStyleSelection(style: string): MeepleStyleSelection {
  const { family, finish, large } = splitMeepleStyle(style);
  const variant = large ? `${family}${LARGE_STYLE_SUFFIX}` : family;
  const choice =
    meepleStyleFamilies.find(
      ({ style, xlStyle }) => variant === style || variant === xlStyle,
    ) ?? classicFamily;
  return {
    family: choice,
    xl: variant === choice.xlStyle,
    finish: finish === "outlined" || finish === "contrast" ? finish : undefined,
  };
}

export function formatMeepleStyle({ family, xl, finish }: MeepleStyleSelection) {
  const variant = xl ? family.xlStyle : family.style;
  if (!finish) return variant;

  const { baseStyle, large } = splitMeepleStyle(variant);
  return `${baseStyle}-${finish}${large ? LARGE_STYLE_SUFFIX : ""}`;
}

export function meepleStyleClassName(style: string): string {
  const { baseStyle, family, finish, large } = splitMeepleStyle(style);
  const classes = [`meeple-style-${baseStyle}`];
  if (large) classes.push("meeple-size-large");
  if (family) {
    classes.push("meeple-style-wooden", `meeple-family-${family}`);
    if (finish) classes.push(`meeple-finish-${finish}`);
  }
  return classes.join(" ");
}
