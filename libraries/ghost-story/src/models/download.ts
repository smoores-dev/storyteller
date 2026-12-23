/* eslint-disable no-console */

import { createHash } from "node:crypto"
import { createWriteStream } from "node:fs"
import { mkdir, rm } from "node:fs/promises"
import path from "node:path"

import chalk from "chalk"
import { Presets, SingleBar } from "cli-progress"

export interface DownloadOptions {
  url: string
  destPath: string
  expectedSize?: number
  /** verified after the download, the file is removed when it doesn't match */
  expectedSha256?: string | undefined
  printOutput?: boolean
  onProgress?: ((downloaded: number, total: number) => void) | undefined
  signal?: AbortSignal | null | undefined
}

export async function downloadFile(options: DownloadOptions): Promise<void> {
  const {
    url,
    destPath,
    expectedSize,
    expectedSha256,
    printOutput = true,
    onProgress,
    signal,
  } = options

  console.log(`Downloading file from ${url} to ${destPath}`)
  const response = await fetch(url, { signal: signal ?? null })

  if (!response.ok) {
    throw new Error(
      `Failed to download: ${response.status} ${response.statusText}`,
    )
  }

  const contentLength = response.headers.get("content-length")
  const totalSize = contentLength
    ? parseInt(contentLength, 10)
    : (expectedSize ?? 0)

  if (!response.body) {
    throw new Error("Response body is null")
  }

  await mkdir(path.dirname(destPath), { recursive: true })

  const fileStream = createWriteStream(destPath)

  const progressBar = new SingleBar(
    {
      etaBuffer: 2,
      hideCursor: null,
      noTTYOutput: !process.stderr.isTTY,
      autopadding: true,
      format: `${chalk.yellow("{bar}")} | {percentage}% | {current}/{sum} MB | ({speed} MB/s)`,
    },
    Presets.shades_classic,
  )

  const reader =
    response.body.getReader() as ReadableStreamDefaultReader<Uint8Array>
  const hash = expectedSha256 ? createHash("sha256") : null

  let downloaded = 0
  let lastTime = Date.now()
  let lastDownloaded = 0

  if (printOutput) {
    progressBar.start(totalSize, 0, {
      current: "0 MB",
      sum: `${(totalSize / 1024 / 1024).toFixed(2)} MB`,
      speed: 0,
    })
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition, no-constant-condition
    while (true) {
      const { done, value } = await reader.read()

      if (done) {
        break
      }

      downloaded += value.length
      fileStream.write(value)
      hash?.update(value)

      onProgress?.(downloaded, totalSize)

      if (printOutput && totalSize > 0) {
        const deltaTime = Date.now() - lastTime

        const shouldPrint = deltaTime > 1000 || downloaded === totalSize

        if (shouldPrint) {
          const speed =
            (downloaded - lastDownloaded) / 1024 / 1024 / (deltaTime / 1000)
          lastTime = Date.now()
          lastDownloaded = downloaded

          progressBar.update(downloaded, {
            current: (downloaded / 1024 / 1024).toFixed(2),
            sum: (totalSize / 1024 / 1024).toFixed(2),
            speed: speed.toFixed(2),
          })
        }
      }
    }
  } finally {
    fileStream.end()
    if (printOutput) {
      progressBar.stop()
    }
  }

  await new Promise<void>((resolve, reject) => {
    fileStream.on("finish", resolve)
    fileStream.on("error", reject)
  })

  if (expectedSha256) {
    const actualSha256 = hash?.digest("hex")
    if (actualSha256 !== expectedSha256) {
      await rm(destPath, { force: true })
      throw new Error(
        `Checksum mismatch for ${destPath} (expected ${expectedSha256}, got ${actualSha256})`,
      )
    }
  }
}
