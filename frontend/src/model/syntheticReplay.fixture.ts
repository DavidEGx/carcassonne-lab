import { parseGamePath } from "./GameCodec";

// A full game generated with a seeded shuffle and legal moves from the game
// engine. It exercises scoring and merges without using a recorded match.
const stack = "o_ZVWd7Q9dQDbV8pavxsdJRD8VMCgQiGlTXbWz8qPIxcuJXALzGUxJo";
const movements =
  "2133124121L5314132c21313414212c122t123q122b142211441224131K333c141J024r032H042a014Z013b033s023K151101540242042H024H042r051H0431033H034a043a0611015b025r034s01640321043L016a044b0521024c0333052J034L0344025c017a061K035205330251253c17120621062c044t035c052t026K053s044J018Z0173052a0262035J3";

export function syntheticReplay() {
  return parseGamePath(
    `0/0/${stack}/${movements}`,
    ["Rowan", "Sage"],
    ["red", "blue"],
  );
}
