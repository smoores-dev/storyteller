import { type ReviewerFetchers } from "../types.ts"

import { type ZipSource, createZipReader } from "./zip.ts"

export type GnpHostOptions = {
  ebook: ZipSource
  gnp: ZipSource
  audio: (track: string) => string | Promise<string>
}

export type GnpHost = Pick<
  ReviewerFetchers,
  "fetchPublicationResource" | "resolveAudio"
>

export function createGnpHost({ ebook, gnp, audio }: GnpHostOptions): GnpHost {
  const readers = {
    ebook: createZipReader(ebook),
    readaloud: createZipReader(gnp),
  }

  return {
    fetchPublicationResource: (publication, href) => readers[publication](href),
    resolveAudio: async ({ track }) => ({ url: await audio(track), offset: 0 }),
  }
}
