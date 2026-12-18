import { readdir, readFile, writeFile } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import { argv, cwd, env, exit, stdout } from "node:process"

import Db from "better-sqlite3"

import { extractZip } from "@/assets/zip"

const DB_FILENAME = "storyteller.db"

async function rewriteAssetPaths(dataDir: string) {
  const { assetsDir } = JSON.parse(
    await readFile(join(dataDir, "dev-dump.json"), "utf-8"),
  ) as { assetsDir: string }

  const sqlite = new Db(join(dataDir, DB_FILENAME))
  try {
    for (const table of ["ebook", "audiobook", "readaloud"]) {
      sqlite
        .prepare(
          `update ${table}
           set filepath = @to || substr(filepath, length(@from) + 1)
           where substr(filepath, 1, length(@from)) = @from`,
        )
        .run({
          from: join(assetsDir, "/"),
          to: join(dataDir, "assets", "/"),
        })
    }
  } finally {
    sqlite.close()
  }
}

async function setEnv(path: string, values: Record<string, string>) {
  const contents = await readFile(path, "utf-8").catch(() => "")
  const lines = contents.split("\n").map((line) => {
    const key = line.split("=")[0] ?? ""
    return key in values ? `# ${line}` : line
  })

  while (lines.at(-1) === "") {
    lines.pop()
  }

  for (const [key, value] of Object.entries(values)) {
    lines.push(`${key}=${value}`)
  }

  await writeFile(path, `${lines.join("\n")}\n`)
}

async function main() {
  const [zipArg, dirArg] = argv.slice(2)
  if (!zipArg) {
    console.error("Usage: yarn dev:snapshot <dump.zip> [data directory]")
    exit(1)
  }

  const invokedFrom = env["INIT_CWD"] ?? cwd()
  const zipPath = resolve(invokedFrom, zipArg)
  const dataDir = dirArg
    ? resolve(invokedFrom, dirArg)
    : resolve(cwd(), "../../dev-data/snapshots", basename(zipPath, ".zip"))

  const existing = await readdir(dataDir).catch(() => [])
  if (existing.length) {
    console.error(`${dataDir} is not empty, pick another data directory`)
    exit(1)
  }

  await extractZip(zipPath, dataDir)
  await rewriteAssetPaths(dataDir)

  const values = {
    STORYTELLER_DATA_DIR: dataDir,
    STORYTELLER_DB_FILENAME: DB_FILENAME,
  }
  await setEnv(join(cwd(), ".env.local"), values)

  const overridePath = join(cwd(), ".env.development.local")
  const override = await readFile(overridePath, "utf-8").catch(() => "")
  if (/^STORYTELLER_(DATA_DIR|DB_FILENAME)=/m.test(override)) {
    await setEnv(overridePath, values)
  }

  stdout.write(`Loaded the dump into ${dataDir}. Start it with yarn dev:web\n`)
}

void main()
