export declare function escapeQuotes(input: string): string;
export declare function quotePath(path: string): string;
export type ChapterInfo = {
    id: number;
    startTime: number;
    endTime: number;
    title?: string | undefined;
};
export type TrackInfo = Awaited<ReturnType<typeof getTrackMetadata>>;
export type AttachedPicMeta = {
    mimeType: string;
    kind: "coverFront" | "coverBack" | "unknown";
    name?: string | undefined;
    description?: string | undefined;
};
export type AttachedPic = AttachedPicMeta & {
    data: Uint8Array;
};
export declare function getTrackMetadata(path: string): Promise<{
    duration: number;
    bitRate: number | undefined;
    tags: {
        title: string | undefined;
        subtitle: string | undefined;
        date: string | undefined;
        album: string | undefined;
        albumArtist: string | undefined;
        artist: string | undefined;
        performer: string | undefined;
        composer: string | undefined;
        comment: string | undefined;
        description: string | undefined;
        publisher: string | undefined;
    };
    raw: {
        [k: string]: string;
    };
    chapters: {
        id: number;
        startTime: number;
        endTime: number;
        title: string | undefined;
    }[];
    attachedPicMeta: AttachedPicMeta | undefined;
}>;
export declare function extractCoverArtData(path: string): Promise<Uint8Array>;
export declare function writeTrackMetadata(path: string, trackInfo: TrackInfo, attachedPic?: AttachedPic): Promise<void>;
export declare function getTrackMetadataFromBuffer(buffer: Uint8Array): Promise<{
    duration: number;
    bitRate: number | undefined;
    tags: {
        title: string | undefined;
        subtitle: string | undefined;
        date: string | undefined;
        album: string | undefined;
        albumArtist: string | undefined;
        artist: string | undefined;
        performer: string | undefined;
        composer: string | undefined;
        comment: string | undefined;
        description: string | undefined;
        publisher: string | undefined;
    };
    raw: {
        [k: string]: string;
    };
    chapters: {
        id: number;
        startTime: number;
        endTime: number;
        title: string | undefined;
    }[];
    attachedPicMeta: AttachedPicMeta | undefined;
}>;
