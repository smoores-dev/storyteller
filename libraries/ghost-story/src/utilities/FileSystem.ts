import * as os from "node:os"
import { isAbsolute, join } from "node:path"

export function getAppDataDir(appName: string) {
  let dataDir: string

  const platform = process.platform
  const homeDir = os.homedir()

  if (platform === "win32") {
    dataDir = join(homeDir, "AppData", "Local", appName)
  } else if (platform === "darwin") {
    dataDir = join(homeDir, "Library", "Application Support", appName)
  } else if (platform === "linux") {
    const xdgDataHome = process.env["XDG_DATA_HOME"]
    const userDataDir =
      xdgDataHome && isAbsolute(xdgDataHome)
        ? xdgDataHome
        : join(homeDir, ".local", "share")

    dataDir = join(userDataDir, appName)
  } else {
    throw new Error(`Unsupport platform ${platform}`)
  }

  return dataDir
}
