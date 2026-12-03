export type GameLoadErrorCode =
  | "unsupported-version"
  | "invalid-position"
  | "invalid-stack"
  | "invalid-movement"
  | "illegal-replay";

class GameLoadError extends Error {
  code: GameLoadErrorCode;

  constructor(code: GameLoadErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "GameLoadError";
  }
}

export default GameLoadError;
