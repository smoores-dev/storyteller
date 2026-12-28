import { MediaType } from "@storyteller-platform/media-types";
export declare const AUDIO_ENCODERS: {
    readonly mp3: "libmp3lame";
    readonly aac: "aac";
    readonly opus: "libopus";
    readonly vorbis: "libvorbis";
    readonly flac: "flac";
    readonly alac: "alac";
    readonly wav: "pcm_s16le";
    readonly aiff: "pcm_s16be";
};
export type AudioEncoder = (typeof AUDIO_ENCODERS)[keyof typeof AUDIO_ENCODERS];
export declare function audioTypeForCodec(codec: string | null | undefined): MediaType | null;
export declare function imageTypeForCodec(codec: string | null | undefined): MediaType | null;
