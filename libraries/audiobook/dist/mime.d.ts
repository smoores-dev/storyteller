export declare const COVER_IMAGE_FILE_EXTENSIONS: readonly [".jpeg", ".jpg", ".png", ".svg"];
export declare const MP3_FILE_EXTENSIONS: readonly [".mp3"];
export declare const MPEG4_FILE_EXTENSIONS: readonly [".mp4", ".m4a", ".m4b"];
export declare const AAC_FILE_EXTENSIONS: readonly [".aac"];
export declare const OGG_FILE_EXTENSIONS: readonly [".ogg", ".oga", ".mogg"];
export declare const OPUS_FILE_EXTENSIONS: readonly [".opus"];
export declare const WAVE_FILE_EXTENSIONS: readonly [".wav"];
export declare const AIFF_FILE_EXTENSIONS: readonly [".aiff"];
export declare const FLAC_FILE_EXTENSIONS: readonly [".flac"];
export declare const ALAC_FILE_EXTENSIONS: readonly [".alac"];
export declare const WEBM_FILE_EXTENSIONS: readonly [".weba"];
export declare const AUDIO_FILE_EXTENSIONS: readonly [".mp3", ".aac", ".mp4", ".m4a", ".m4b", ".opus", ".ogg", ".oga", ".mogg", ".wav", ".aiff", ".flac", ".alac", ".weba"];
/**
 * Determines if a file with the given name or extension might contain audio.
 *
 * @remarks
 * Note that extension-based file type determination is only a heuristic; both
 * false negatives and false positives are possible.  False positives are
 * especially likely, since many file types can optionally contain audio.
 *
 * @param ext The extension (or complete filename) to check
 * @returns Whether the file *may* contain audio
 */
export declare function isAudioFile(filenameOrExt: string): boolean;
export declare function isZipArchive(filenameOrExt: string): boolean;
/**
 * Determine the mime type for a given audio file. If multiple possible
 * mime types exist for an extension, will always return the audio-specific
 * type.
 *
 * @remarks
 * The mime-db used by mime-types has several overloaded extensions,
 * which means that it often returns the incorrect type for our use
 * case
 *
 * @param filenameOrExt
 * @returns The mime type
 */
export declare function lookupAudioMime(filenameOrExt: string): string | null;
