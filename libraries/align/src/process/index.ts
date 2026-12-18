export { hashAudioStream } from "../common/ffmpeg.ts"
export {
  type EmissionsAudio,
  moveEmissions,
  readEmissionsAudioHash,
} from "../emit/identity.ts"
export { type AudioEncoding } from "./AudioEncoding.ts"
export {
  type ListAudiobookFilesOptions,
  audioTrackName,
  compareFilestems,
  emissionFilestem,
  listAudiobookFiles,
  toHref,
} from "./audiobookFiles.ts"
export {
  type ProcessOptions,
  type ProcessResult,
  type ProcessedFile,
  type RecordedOutput,
  type TranscodeOutcome,
  isSameEncoding,
  processAudiobook,
  resolveVbrEncoding,
  transcodeOutputPath,
} from "./processAudiobook.ts"
