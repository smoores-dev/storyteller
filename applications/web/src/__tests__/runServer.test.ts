import assert from "node:assert"
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { existsSync } from "node:fs"
import {
  chmod,
  mkdtemp,
  readFile,
  readdir,
  stat,
  writeFile,
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { cwd } from "node:process"

import { describe, it } from "vitest"

const SCRIPT = join(cwd(), "..", "..", "docker-scripts", "run-server.sh")

function toolAvailable(command: string, args: string[]) {
  try {
    execFileSync(command, args, { stdio: "ignore" })
    return true
  } catch {
    return false
  }
}

const canRun =
  toolAvailable("bash", ["-c", "[ ${BASH_VERSINFO[0]} -ge 5 ]"]) &&
  toolAvailable("bash", ["-c", "command -v rotatelogs"])

type Env = Record<string, string | undefined>

type Run = {
  proc: ChildProcess
  exited: Promise<number | null>
  stdout: () => string
}

function startLauncher(dataDir: string, entry: string, env: Env = {}): Run {
  const proc = spawn("bash", [SCRIPT, entry], {
    env: { ...process.env, STORYTELLER_DATA_DIR: dataDir, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  })

  let stdout = ""
  proc.stdout.on("data", (chunk: Buffer) => {
    stdout += chunk.toString()
  })
  proc.stderr.on("data", () => {})

  const exited = new Promise<number | null>((resolve) => {
    proc.on("exit", (code) => {
      resolve(code)
    })
  })

  return { proc, exited, stdout: () => stdout }
}

async function readLogLines(dataDir: string) {
  const [name, ...rest] = await readdir(join(dataDir, "logs"))
  assert.ok(name)
  assert.deepStrictEqual(rest, [])

  const content = await readFile(join(dataDir, "logs", name), "utf-8")
  return content.trim().split("\n")
}

async function setup(childSource: string) {
  const dataDir = await mkdtemp(join(tmpdir(), "st-launcher-"))
  const entry = join(dataDir, "child.mjs")
  await writeFile(entry, childSource)
  return { dataDir, entry }
}

function waitFor(run: Run, text: string) {
  return new Promise<void>((resolve) => {
    const check = () => {
      if (run.stdout().includes(text)) {
        resolve()
      } else {
        setTimeout(check, 20)
      }
    }
    check()
  })
}

describe("run-server.sh", { skip: !canRun }, () => {
  it("captures output to the daily file and records the exit code", async () => {
    const { dataDir, entry } = await setup(`
      process.stdout.write(JSON.stringify({ level: 30, time: Date.now(), msg: "hello" }) + "\\n")
      console.error("FATAL ERROR: something broke")
      process.exit(3)
    `)

    const run = startLauncher(dataDir, entry)
    const code = await run.exited

    assert.strictEqual(code, 3)

    const lines = await readLogLines(dataDir)

    assert.strictEqual(lines.length, 3)
    assert.match(lines[0] ?? "", /"msg":"hello"/)
    assert.strictEqual(lines[1], "FATAL ERROR: something broke")

    const exit = JSON.parse(lines[2] ?? "") as Record<string, unknown>
    assert.strictEqual(exit["level"], 60)
    assert.strictEqual(exit["code"], 3)
    assert.strictEqual(exit["src"], "launcher")
    assert.match(String(exit["msg"]), /exited with code 3/)

    assert.match(run.stdout(), /"msg":"hello"/)
    assert.match(run.stdout(), /exited with code 3/)
  })

  it("records a signal death", async () => {
    const { dataDir, entry } = await setup(`
      process.stdout.write("ready\\n")
      process.kill(process.pid, "SIGSEGV")
    `)

    const run = startLauncher(dataDir, entry)
    const code = await run.exited

    assert.strictEqual(code, 139)

    const lines = await readLogLines(dataDir)
    const exit = JSON.parse(lines.at(-1) ?? "") as Record<string, unknown>

    assert.strictEqual(exit["level"], 60)
    assert.match(String(exit["msg"]), /killed by SIGSEGV/)
  })

  it("forwards SIGTERM and exits cleanly", async () => {
    const { dataDir, entry } = await setup(`
      process.on("SIGTERM", () => {
        process.stdout.write("bye\\n")
        process.exit(0)
      })
      setInterval(() => {}, 1000)
      process.stdout.write("ready\\n")
    `)

    const run = startLauncher(dataDir, entry)
    await waitFor(run, "ready")
    run.proc.kill("SIGTERM")
    const code = await run.exited

    assert.strictEqual(code, 0)

    const lines = await readLogLines(dataDir)

    assert.strictEqual(lines.at(-2), "bye")
    const exit = JSON.parse(lines.at(-1) ?? "") as Record<string, unknown>
    assert.strictEqual(exit["level"], 30)
    assert.match(String(exit["msg"]), /stopped/)
  })
})

describe("the secret key in run-server.sh", { skip: !canRun }, () => {
  const NO_KEY: Env = {
    STORYTELLER_SECRET_KEY: undefined,
    STORYTELLER_SECRET_KEY_FILE: undefined,
  }

  const PRINT_KEY_ENV = `
    const { STORYTELLER_SECRET_KEY, STORYTELLER_SECRET_KEY_FILE } = process.env
    console.log(JSON.stringify({ STORYTELLER_SECRET_KEY, STORYTELLER_SECRET_KEY_FILE }))
  `

  async function keyEnvSeenByServer(dataDir: string, entry: string, env: Env) {
    await startLauncher(dataDir, entry, env).exited

    const lines = await readLogLines(dataDir)
    return JSON.parse(lines.at(-2) ?? "") as Env
  }

  it("makes a key for a new library and keeps it", async () => {
    const { dataDir, entry } = await setup(PRINT_KEY_ENV)
    const keyFile = join(dataDir, "secret.key")

    const seen = await keyEnvSeenByServer(dataDir, entry, NO_KEY)
    assert.deepStrictEqual(seen, { STORYTELLER_SECRET_KEY_FILE: keyFile })

    const key = await readFile(keyFile, "utf-8")
    assert.match(key, /^[0-9a-f]{64}$/)

    const { mode } = await stat(keyFile)
    assert.strictEqual(mode & 0o777, 0o600)

    const [made] = await readLogLines(dataDir)
    assert.match(made ?? "", /no secret key set, made one in .*secret\.key/)
    assert.ok(!made?.includes(key))

    const seenOnRestart = await keyEnvSeenByServer(dataDir, entry, NO_KEY)
    assert.deepStrictEqual(seenOnRestart, seen)

    await writeFile(join(dataDir, "storyteller.db"), "")

    const seenWithLibrary = await keyEnvSeenByServer(dataDir, entry, NO_KEY)
    assert.deepStrictEqual(seenWithLibrary, seen)
    assert.strictEqual(await readFile(keyFile, "utf-8"), key)
  })

  it("closes a key file that others can read", async () => {
    const { dataDir, entry } = await setup(PRINT_KEY_ENV)
    const keyFile = join(dataDir, "secret.key")
    await writeFile(keyFile, "put here by hand")
    await chmod(keyFile, 0o644)

    const seen = await keyEnvSeenByServer(dataDir, entry, NO_KEY)
    assert.deepStrictEqual(seen, { STORYTELLER_SECRET_KEY_FILE: keyFile })
    assert.strictEqual(await readFile(keyFile, "utf-8"), "put here by hand")

    const { mode } = await stat(keyFile)
    assert.strictEqual(mode & 0o777, 0o600)
  })

  it.each([
    ["STORYTELLER_SECRET_KEY", "my own key"],
    ["STORYTELLER_SECRET_KEY_FILE", "/run/secrets/secret_key"],
  ])("uses your own %s", async (name, value) => {
    const { dataDir, entry } = await setup(PRINT_KEY_ENV)
    const keyFile = join(dataDir, "secret.key")
    const env = { ...NO_KEY, [name]: value }

    const seen = await keyEnvSeenByServer(dataDir, entry, env)
    assert.deepStrictEqual(seen, { [name]: value })
    assert.ok(!existsSync(keyFile))

    await writeFile(keyFile, "made earlier")

    const seenLater = await keyEnvSeenByServer(dataDir, entry, env)
    assert.deepStrictEqual(seenLater, { [name]: value })
  })

  it("counts a blank key as no key", async () => {
    const { dataDir, entry } = await setup(PRINT_KEY_ENV)

    const seen = await keyEnvSeenByServer(dataDir, entry, {
      STORYTELLER_SECRET_KEY: "",
      STORYTELLER_SECRET_KEY_FILE: "",
    })

    assert.strictEqual(
      seen["STORYTELLER_SECRET_KEY_FILE"],
      join(dataDir, "secret.key"),
    )
  })

  it("makes a new key for a library that lost its own", async () => {
    const { dataDir, entry } = await setup(PRINT_KEY_ENV)
    const keyFile = join(dataDir, "secret.key")
    await writeFile(join(dataDir, "storyteller.db"), "")

    const seen = await keyEnvSeenByServer(dataDir, entry, NO_KEY)
    assert.deepStrictEqual(seen, { STORYTELLER_SECRET_KEY_FILE: keyFile })
    assert.match(await readFile(keyFile, "utf-8"), /^[0-9a-f]{64}$/)

    const [made] = await readLogLines(dataDir)
    assert.match(made ?? "", /no secret key set, made one in .*secret\.key/)
  })
})
