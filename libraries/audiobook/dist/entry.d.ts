import { type AttachedPic, type TrackInfo } from "./ffmpeg.ts";
import { type AudiobookChapter, type AudiobookResource } from "./resources.ts";
export interface Uint8ArrayEntry {
    filename: string;
    data: Uint8Array;
}
export declare class AudiobookEntry {
    filename: string;
    private info;
    private coverArt;
    constructor(filename: string);
    getInfo(): Promise<TrackInfo>;
    getMetadataTags(): Promise<TrackInfo["tags"]>;
    getRawTags(): Promise<Record<string, string>>;
    getTitle(): Promise<string | null>;
    setTitle(title: string): Promise<void>;
    getTrackTitle(): Promise<string | null>;
    setTrackTitle(trackTitle: string): Promise<void>;
    getSubtitle(): Promise<string | null>;
    setSubtitle(subtitle: string): Promise<void>;
    getDescription(): Promise<string | null>;
    setDescription(description: string): Promise<void>;
    getAuthors(): Promise<string[]>;
    setAuthors(authors: string[]): Promise<void>;
    getNarrators(): Promise<string[]>;
    setNarrators(narrators: string[]): Promise<void>;
    getCoverArt(): Promise<AttachedPic | null>;
    setCoverArt(picture: AttachedPic): void;
    getPublisher(): Promise<string | null>;
    setPublisher(publisher: string): Promise<void>;
    getReleaseDate(): Promise<Date | null>;
    setReleaseDate(date: Date): Promise<void>;
    getDuration(): Promise<number>;
    getBitRate(): Promise<number | undefined>;
    getResource(): Promise<AudiobookResource>;
    getChapters(): Promise<AudiobookChapter[]>;
    setChapters(chapters: AudiobookChapter[]): Promise<void>;
    saveAndClose(): Promise<void>;
}
