import { z } from "zod/v4"

import {
  CTC_DEVICES,
  CTC_DTYPES,
  CTC_MODEL_FAMILIES,
  CTC_MODEL_VARIANTS,
} from "./constants.ts"

export const PROTOCOL_VERSION = 1

const resolvedCtcDevice = z.enum(CTC_DEVICES).exclude(["auto"])

export const errorSchema = z
  .object({ error: z.string() })
  .meta({ id: "Error", description: "What went wrong, in plain English." })

export const remoteCtcRunSchema = z
  .object({
    variant: z.enum(CTC_MODEL_VARIANTS),
    dtype: z.enum(CTC_DTYPES),
    device: resolvedCtcDevice,
    batchSize: z.int().positive().meta({
      description:
        "How many chunks go through the model at once. Defined by server.",
    }),
    chunkSeconds: z.number().positive().meta({
      description:
        "The seconds of audio each chunk contributes to the emissions. Ranges start and end on multiples of it.",
    }),
    startOffsetSeconds: z.number(),
    endOffsetSeconds: z.number(),
  })
  .meta({
    id: "RemoteCtcRun",
    description:
      "The details of a specific CTC run. Used to store in emissions headers for follow ups",
  })

export type RemoteCtcRun = z.infer<typeof remoteCtcRunSchema>

export const emissionCapabilitiesSchema = z
  .object({
    device: resolvedCtcDevice.meta({
      description:
        "The device (type of GPU/CPU) the server runs models on right now.",
    }),
    devices: z.array(resolvedCtcDevice).meta({
      description: "Every device (type of GPU/CPU) available on this machine.",
    }),
  })
  .meta({ id: "EmissionCapabilities" })

export type EmissionCapabilities = z.infer<typeof emissionCapabilitiesSchema>

const runFields = {
  model: z.enum(CTC_MODEL_FAMILIES).default("mms").meta({
    description: "The model family.",
  }),
  language: z.string().min(1).optional().meta({
    description:
      "A language code such as en or zh. Families with one model per language need it.",
  }),
  dtype: z.enum(CTC_DTYPES).optional().meta({
    description:
      "The precision on a GPU. Leave it out for the family's default. The CPU always runs fp32.",
  }),
}

export const runQuerySchema = z.object(runFields)

export const sha256Schema = z
  .string()
  .regex(/^[a-f0-9]{64}$/)
  .meta({ description: "SHA-256 of the file, in lowercase hex." })

export const storedFileSchema = z
  .object({ sha256: sha256Schema, size: z.int().nonnegative() })
  .meta({ id: "StoredFile" })

export type StoredFile = z.infer<typeof storedFileSchema>

export const fileQuerySchema = z.object({
  ext: z
    .string()
    .regex(/^\.[A-Za-z0-9]{1,8}$/)
    .optional()
    .meta({
      description:
        "The extension of the file, such as .mp3 or .m4b. It helps ffmpeg recognize the format.",
    }),
})

export const JOB_STATES = [
  "queued",
  "running",
  "done",
  "failed",
  "cancelled",
] as const

export type JobState = (typeof JOB_STATES)[number]

export function jobSchema<Result extends z.ZodType>(
  result: Result,
  id: string,
) {
  return z
    .object({
      id: z.string(),
      type: z
        .string()
        .meta({ description: "The kind of work, such as emissions." }),
      state: z.enum(JOB_STATES),
      revision: z.int().nonnegative().meta({
        description:
          "Increments one on every change. Pass it back as revision to wait for the next change.",
      }),
      progress: z
        .object({ done: z.int().nonnegative(), total: z.int().nonnegative() })
        .nullable(),
      result: result.nullable().meta({
        description: "What the job produced, once it is done.",
      }),
      error: z.string().nullable(),
      createdAt: z.iso.datetime(),
      updatedAt: z.iso.datetime(),
    })
    .meta({ id })
}

export type Job<Result = unknown> = Omit<
  z.infer<ReturnType<typeof jobSchema<z.ZodUnknown>>>,
  "result"
> & { result: Result | null }

export const jobQuerySchema = z.object({
  wait: z.coerce.number().int().min(0).max(30).optional().meta({
    description:
      "Hold the request for up to this many seconds until the job changes.",
  }),
  revision: z.coerce.number().int().nonnegative().optional().meta({
    description:
      "The revision the client already has. Waiting ends when the job moves past it.",
  }),
})

export const emissionInputSchema = z
  .object({
    file: sha256Schema.meta({
      description: "SHA-256 of an audio file uploaded to /v1/files.",
    }),
    ...runFields,
    range: z
      .object({
        start: z.number().nonnegative(),
        end: z.number().positive().optional(),
      })
      .optional()
      .meta({
        description:
          "Range of the file to compute, on multiples of the run's chunkSeconds. Omit to run to the end of the file. Emissions of consecutive ranges join into the emissions of the whole file.",
      }),
  })
  .meta({ id: "EmissionInput" })

export type EmissionInput = z.input<typeof emissionInputSchema>

const timingSchema = z
  .object({
    totalMs: z.number(),
    wallClockMs: z.number(),
    phases: z.array(
      z.object({
        name: z.string(),
        duration: z.number(),
        percentage: z.number(),
      }),
    ),
    metadata: z.record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean()]),
    ),
  })
  .meta({
    description: "Duration of each stage. Meant for logs.",
  })

export const emissionResultSchema = z
  .object({
    run: remoteCtcRunSchema,
    range: z
      .object({ start: z.number(), end: z.number() })
      .meta({ description: "The seconds of the file the emissions cover." }),
    timing: timingSchema,
    emissions: storedFileSchema.meta({
      description: "The .emissions file. Download it from /v1/files.",
    }),
  })
  .meta({ id: "EmissionResult" })

export type RemoteEmissionResult = z.infer<typeof emissionResultSchema>

export const modelSchema = z
  .object({
    id: z.string().meta({ description: "What to pass as model." }),
    object: z.literal("model"),
    created: z.int(),
    owned_by: z.string(),
    service: z
      .string()
      .meta({ description: "The service that runs the model." }),
    languages: z.array(z.string()).optional().meta({
      description:
        "The languages the model supports, for families with one model per language.",
    }),
  })
  .meta({ id: "Model" })

export type Model = z.infer<typeof modelSchema>

export const modelListSchema = z
  .object({ object: z.literal("list"), data: z.array(modelSchema) })
  .meta({ id: "ModelList" })
