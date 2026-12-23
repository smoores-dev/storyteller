import { type AudioFormat } from "../audio/AudioFormat.ts"
import { type AudioInput, resolveAudioSource } from "../audio/AudioSource.ts"
import { type CtcOptions } from "../emission/CtcEmission.ts"
import {
  type EmissionTokenizer,
  type Emissions,
} from "../emission/Emissions.ts"
// import { type Wav2Vec2ServerOptions } from "../emission/Wav2Vec2ServerEmission.ts"
import { extendDeep } from "../utilities/ObjectUtilities.ts"
import { type TimingSummary, createTiming } from "../utilities/Timing.ts"

export {
  type EmissionData,
  decodeEmissions,
  encodeEmissions,
} from "../emission/encoding.ts"
export {
  type EmissionTokenizer,
  type Emissions,
} from "../emission/Emissions.ts"
export {
  type SentencePieceModel,
  encodeUnigram,
  readSentencePieceModel,
  unigramText,
  unigramTokenizer,
} from "../emission/sentencepiece.ts"

export async function emit(
  input: AudioInput,
  options: EmissionOptions,
): Promise<EmissionResult> {
  const opts = extendDeep(defaultEmissionOptions, options) as EmissionOptions

  const timing = createTiming()

  timing.setMetadata("engine", opts.engine)

  const source = resolveAudioSource(input, opts.inputFormat)
  timing.setMetadata("inputFormat", source.format)

  switch (opts.engine) {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    case "ctc-local": {
      const Wav2Vec2Emission = await import("../emission/CtcEmission.ts")

      const result = await Wav2Vec2Emission.emit(
        source,
        timing,
        opts.options,
        opts.signal,
      )

      return {
        ...result,
        timing: timing.summary(),
      }
    }
    // case "wav2vec-server": {
    //   const Wav2Vec2ServerEmission = await import(
    //     "../emission/Wav2Vec2ServerEmission.ts"
    //   )
    //
    //   timing.setMetadata("baseURL", opts.options.baseURL)
    //
    //   const result = await Wav2Vec2ServerEmission.emit(
    //     source,
    //     timing,
    //     opts.options,
    //     opts.signal,
    //   )
    //
    //   return {
    //     ...result,
    //     timing: timing.summary(),
    //   }
    // }
    default: {
      throw new Error(`Unknown engine: ${(opts as { engine: string }).engine}`)
    }
  }
}

interface BaseEmissionOptions {
  signal?: AbortSignal | null | undefined
  inputFormat?: AudioFormat
}

export type EmissionOptions = BaseEmissionOptions & {
  engine: "ctc-local"
  options: CtcOptions
}
// | (BaseEmissionOptions & {
//     engine: "wav2vec-server"
//     options: Wav2Vec2ServerOptions
//   })

const defaultEmissionOptions: Partial<EmissionOptions> = {
  engine: "ctc-local",
}

export interface EmissionResult {
  emissions: Emissions
  numFrames: number
  vocab: Map<string, number>
  blankIndex: number
  timing: TimingSummary
  secondsPerChunk: number
  framesPerChunk: number
  secondsPerFrame: number
  startOffsetSeconds: number
  endOffsetSeconds: number
  tokenizer: EmissionTokenizer | null
}
