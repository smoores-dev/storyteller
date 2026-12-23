import path from "node:path"

import { getAppDataDir } from "../utilities/FileSystem.ts"

export const GITLAB_PROJECT_ID = "67994333"

export function getModelDir(): string {
  return path.join(getAppDataDir("ghost-story"), "models")
}
