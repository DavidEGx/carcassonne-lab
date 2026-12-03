import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const moduleDirectory = dirname(fileURLToPath(import.meta.url));

export const BACKEND_ROOT =
  basename(moduleDirectory) === "dist"
    ? resolve(moduleDirectory, "..")
    : moduleDirectory;
