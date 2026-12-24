import { rm } from "node:fs/promises"

import { Server, type Upload } from "@tus/server"
import { Hono } from "hono"
import { type HonoOpenApiDocument } from "hono-zod-openapi"

import {
  fileQuerySchema,
  sha256Schema,
} from "@storyteller/ghost-story/protocol"

import { type DiskFileStore, HashMismatchError } from "./files.ts"

type UploadMetadata = {
  sha256: string
  ext?: string | undefined
}

class TusError extends Error {
  readonly body: string

  constructor(
    readonly status_code: number,
    message: string,
  ) {
    super(message)
    this.body = `${message}\n`
  }
}

function metadataError(message: string) {
  return new TusError(400, message)
}

function readMetadata(upload: Upload): UploadMetadata {
  const sha256 = sha256Schema.safeParse(upload.metadata?.["sha256"])
  if (!sha256.success) {
    throw metadataError(
      "Upload-Metadata requires a lowercase SHA-256 in the sha256 field",
    )
  }

  const extValue = upload.metadata?.["ext"]
  const ext =
    extValue === undefined
      ? undefined
      : fileQuerySchema.shape.ext.safeParse(extValue)
  if (ext && !ext.success) {
    throw metadataError(
      "Upload-Metadata ext must be an extension such as .mp3 or .m4b",
    )
  }

  return {
    sha256: sha256.data,
    ext: ext?.success ? ext.data : undefined,
  }
}

async function removeTusFiles(path: string): Promise<void> {
  await Promise.all([
    rm(path, { force: true }),
    rm(`${path}.json`, { force: true }),
  ])
}

const unauthorized = { description: "Unauthorized." }
const notFound = { description: "The upload does not exist." }

export const uploadOpenApiPaths: NonNullable<HonoOpenApiDocument["paths"]> = {
  "/v1/uploads": {
    post: {
      tags: ["Uploads"],
      summary: "Create a resumable upload",
      description:
        "Use tus 1.0.0 with Upload-Length and Upload-Metadata. Metadata requires sha256 and may include ext.",
      responses: {
        "201": { description: "The upload was created." },
        "400": { description: "The tus request or metadata is invalid." },
        "401": unauthorized,
        "412": { description: "Tus-Resumable is missing." },
      },
    },
    options: {
      tags: ["Uploads"],
      summary: "List tus capabilities",
      responses: {
        "204": { description: "The supported tus extensions." },
        "401": unauthorized,
      },
    },
  },
  "/v1/uploads/{id}": {
    parameters: [
      {
        name: "id",
        in: "path",
        required: true,
        schema: { type: "string" },
      },
    ],
    head: {
      tags: ["Uploads"],
      summary: "Check an upload offset",
      responses: {
        "200": { description: "The current upload offset." },
        "401": unauthorized,
        "404": notFound,
        "410": { description: "The upload expired." },
      },
    },
    patch: {
      tags: ["Uploads"],
      summary: "Write an upload chunk",
      description:
        "Send application/offset+octet-stream with Upload-Offset. The final chunk verifies sha256 before storing the file.",
      requestBody: {
        required: true,
        content: {
          "application/offset+octet-stream": {
            schema: { type: "string", format: "binary" },
          },
        },
      },
      responses: {
        "204": { description: "The chunk was written." },
        "400": { description: "The tus request is invalid." },
        "401": unauthorized,
        "404": notFound,
        "409": { description: "The upload offset does not match." },
        "422": {
          description: "The completed file does not match sha256.",
        },
      },
    },
    delete: {
      tags: ["Uploads"],
      summary: "Delete an incomplete upload",
      responses: {
        "204": { description: "The upload was deleted." },
        "401": unauthorized,
        "404": notFound,
      },
    },
  },
}

export function uploadRoutes(files: DiskFileStore): Hono {
  const server = new Server({
    path: "/v1/uploads",
    datastore: files.tusStore,
    getFileIdFromRequest(req) {
      const match = /^\/v1\/uploads\/([a-f0-9]{32})\/?$/.exec(
        new URL(req.url).pathname,
      )
      return match?.[1]
    },
    onUploadCreate(_req, upload) {
      readMetadata(upload)
      return Promise.resolve({})
    },
    async onUploadFinish(_req, upload) {
      const { sha256, ext } = readMetadata(upload)
      const path = upload.storage?.path
      if (!path) {
        throw new TusError(500, "The tus upload has no storage path")
      }

      try {
        await files.adopt(path, { ext, sha256 })
        // PostHandler checks expiration after this hook. The tus file has
        // been adopted and removed, so skip that second lookup.
        upload.creation_date = undefined
      } catch (cause) {
        await removeTusFiles(path)
        if (cause instanceof HashMismatchError) {
          throw new TusError(422, cause.message)
        }
        throw cause
      }
      await removeTusFiles(path)
      return {}
    },
  })

  return new Hono().all("*", (c) => server.handleWeb(c.req.raw))
}
