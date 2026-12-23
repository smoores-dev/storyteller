/* eslint-disable no-console */

import { execSync } from "node:child_process"

import { type InferValue } from "@optique/core"
import PQueue from "p-queue"

import type { serveCommand } from "./parse.ts"

function deviceVariantHint(): string | null {
  const configured = process.env["STORYTELLER_WHISPER_VARIANT"]
  if (configured) {
    return configured
  }
  try {
    execSync("nvidia-smi", { stdio: "ignore" })
    return "cuda"
  } catch {
    return null
  }
}

export async function runServe(
  parsed: InferValue<typeof serveCommand>,
): Promise<void> {
  const apiKey =
    parsed.apiKey ??
    process.env["ESTIE_API_KEY"] ??
    process.env["GHOST_STORY_API_KEY"]
  if (!apiKey) {
    const { randomBytes } = await import("node:crypto")
    console.error(
      `The server needs an API key. Pass --api-key or set ESTIE_API_KEY or GHOST_STORY_API_KEY, for example:\n\n  estie serve --api-key ${randomBytes(24).toString("base64url")}\n\nThen enter the same key in Storyteller.`,
    )
    process.exit(1)
  }

  const { execFile } = await import("node:child_process")
  const { promisify } = await import("node:util")
  for (const tool of [parsed.ffmpeg, parsed.ffprobe]) {
    try {
      await promisify(execFile)(tool, ["-version"])
    } catch {
      console.error(
        `Could not run ${tool}. Install ffmpeg and put it on your PATH, or pass --ffmpeg and --ffprobe.`,
      )
      process.exit(1)
    }
  }

  let server: typeof import("../../server/index.ts")
  try {
    server = await import("../../server/index.ts")
  } catch (error) {
    console.error("Failed to load the inference runtime:", error)
    if (process.platform === "win32") {
      console.error(
        "\nOn Windows this usually means the Microsoft Visual C++ Redistributable is missing. Install the x64 or arm64 build from https://aka.ms/vs/17/release/vc_redist.x64.exe (or vc_redist.arm64.exe) and try again.",
      )
    }
    process.exit(1)
  }

  const jobs = server.memoryJobs()
  const files = await server.diskFileStore({
    maxBytes: parsed.cacheSize * 1024 ** 3,
  })
  const inference = new PQueue({ concurrency: 1 })
  const log = (message: string) => {
    console.log(`[${new Date().toISOString()}] ${message}`)
  }
  const emissions = server.emissionService({
    jobs,
    files,
    inference,
    device: parsed.device,
    batchSize: parsed.batchSize,
    buildVariant: deviceVariantHint(),
    modelDir: parsed.modelDir,
    concurrency: parsed.concurrency,
    ffmpegPath: parsed.ffmpeg,
    ffprobePath: parsed.ffprobe,
    log,
  })
  const services = [emissions]
  const listening = await server.listen(
    server.createServer({ services, files, apiKey }),
    { host: parsed.host, port: parsed.port },
  )
  console.log("estie server")
  console.log(
    `  Services: ${services.map((service) => service.name).join(", ")}`,
  )
  console.log(`  Device: ${emissions.capabilities().device}`)
  const { networkInterfaces } = await import("node:os")
  const addresses =
    parsed.host === "0.0.0.0" || parsed.host === "::"
      ? [
          "localhost",
          ...Object.values(networkInterfaces())
            .flat()
            .filter(
              (address) => address?.family === "IPv4" && !address.internal,
            )
            .map((address) => address?.address),
        ]
      : [parsed.host]
  console.log(`  Listening on port ${parsed.port}. Reach it at:`)
  for (const address of addresses) {
    console.log(`    http://${address}:${parsed.port}`)
  }
  console.log(
    `  From a Docker container on this machine, use http://host.docker.internal:${parsed.port}. Outside Docker Desktop that name needs extra_hosts: ["host.docker.internal:host-gateway"] in the container's compose file.`,
  )
  console.log(
    "  Enter the same API key this server was started with in Storyteller.",
  )

  let closing = false
  const shutdown = () => {
    if (closing) return
    closing = true
    console.log("\nShutting down...")
    listening.close()
    void jobs[Symbol.asyncDispose]()
      .then(() =>
        Promise.all(services.map((service) => service[Symbol.asyncDispose]())),
      )
      .then(() => files[Symbol.asyncDispose]())
      .finally(() => process.exit(0))
  }
  process.on("SIGINT", shutdown)
  process.on("SIGTERM", shutdown)
  process.on("SIGBREAK", shutdown)
}
