# @storyteller/alignment-reviewer

A drop-in React component for reviewing Storyteller alignment reports.

- [Installation](#installation)
- [Usage](#usage)
  - [In a React app](#in-a-react-app)
  - [In a page without React](#in-a-page-without-react)
  - [Sizing](#sizing)
- [Props](#props)
  - [Data](#data)
  - [Embedding](#embedding)
- [Reports](#reports)
- [Audio references](#audio-references)
- [EPUB, GNP and audio files](#epub-gnp-and-audio-files)
  - [S3 CORS](#s3-cors)
  - [Presigned URLs](#presigned-urls)
- [Saving decisions](#saving-decisions)
- [Styling](#styling)
- [Translations](#translations)

## Installation

```shell
npm install @storyteller/alignment-reviewer
```

The main entry needs `react`, `react-dom` and `use-intl` as peer dependencies.
The `standalone` entry bundles all three.

## Usage

### In a React app

```tsx
import {
  AlignmentReviewer,
  createGnpHost,
} from "@storyteller/alignment-reviewer"
import "@storyteller/alignment-reviewer/style.css"

const host = createGnpHost({
  ebook: "https://example.com/books/1/book.epub",
  gnp: "https://example.com/books/1/book.gnp",
  audio: () => "https://example.com/books/1/book.m4b",
})

export function ReportPage() {
  return (
    <AlignmentReviewer
      {...host}
      bookKey="book-1"
      bookTitle="Moby-Dick"
      fetchReport={async () => ({
        id: "v3",
        createdAt: "2026-01-01T00:00:00Z",
        latest: true,
        report: await fetch("/books/1/report.json").then((r) => r.json()),
      })}
    />
  )
}
```

### In a page without React

`@storyteller/alignment-reviewer/standalone` is a single ES module with React
bundled in. It exports everything the main entry does, plus `mount`:

```js
import { mount } from "/alignment-reviewer/standalone.js"

const reviewer = mount(document.getElementById("reviewer"), props)
reviewer.update({ bookTitle: "New title" })
reviewer.unmount()
```

`update` merges the props it's given into the current ones.

Serve `dist/standalone.js` and `dist/style.css` from the package alongside the
page. [`examples/plain-html/index.html`](examples/plain-html/index.html) is a
complete page: a server template (a Rails view, for instance) only has to fill
in the JSON config block and the `csrf-token` meta tag.

### Sizing

The reviewer fills the height of its nearest size container (`100cqh`) and
scrolls inside it. Give the element it's mounted in a height and
`container-type: size`:

```css
#reviewer {
  height: 100vh;
  container-type: size;
}
```

Without a size container it takes the height of the viewport.

## Props

### Data

| Prop                       | Required | Description                                                                                                                                                                              |
| -------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bookKey`                  | yes      | An opaque, stable key for the book. Namespaces the query cache, stored UI state and the audio player.                                                                                    |
| `fetchReport`              | yes      | `(reportId: string \| null) => Promise<ReportEnvelope>`. `null` asks for the latest report. See [Reports](#reports).                                                                     |
| `fetchPublicationResource` | yes      | `(publication: "ebook" \| "readaloud", href: string) => Promise<Blob \| string>`. Reads a file inside the EPUB or the readaloud package. `href` is relative to the package root.         |
| `resolveAudio`             | yes      | `(ref: AudioRef, envelope: ReportEnvelope) => Promise<{ url, offset } \| null>`. See [Audio references](#audio-references).                                                              |
| `fetchPreviousReport`      | no       | `(reportId: string) => Promise<PreviousReport \| null>`. The summary of the report before `reportId`, shown for comparison. Called only when the envelope has a `previousId`.            |
| `fetchDecisions`           | no       | `() => Promise<AlignmentDecisions \| null>`. See [Saving decisions](#saving-decisions).                                                                                                  |
| `saveDecisions`            | no       | `(decisions: AlignmentDecisions) => Promise<AlignmentDecisions>`. Without it, the reviewer is read-only.                                                                                 |
| `fetchEbookManifest`       | no       | `() => Promise<ManifestLike>`. The ebook's reading order and titles. By default the reviewer reads `META-INF/container.xml` and the package document through `fetchPublicationResource`. |
| `fetchGuidedNavigation`    | no       | `(textHref: string) => Promise<{ document, source? } \| null>`. The Guided Navigation document for one spine item. By default it's looked up in the readaloud package's `manifest.json`. |
| `fetchChapterAudio`        | no       | `(textHref: string) => Promise<ChapterAudio \| null>`. Per-sentence transcription data for one chapter. Without it, the pace and drift views are hidden.                                 |

### Embedding

| Prop                                       | Description                                                                                                                                                    |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bookTitle`                                | Shown in the header.                                                                                                                                           |
| `queryClient`                              | A TanStack `QueryClient` to share with the host. By default each reviewer makes its own.                                                                       |
| `locale`, `messages`                       | See [Translations](#translations).                                                                                                                             |
| `theme`                                    | `"light"`, `"dark"` or `"system"`. Unset, the reviewer follows a `.dark` class on an ancestor.                                                                 |
| `className`                                | Added to the root element.                                                                                                                                     |
| `storageKeyPrefix`                         | Prefix for UI state kept in `localStorage`. Defaults to `"alignment-reviewer"`; `null` turns storage off.                                                      |
| `reportId`, `onReportIdChange`             | Which report is open, for hosts that keep it in the URL. Uncontrolled by default.                                                                              |
| `chapterHref`, `onChapterHrefChange`       | Which chapter is open. Uncontrolled by default.                                                                                                                |
| `showPrevious`, `onShowPreviousChange`     | Whether the previous report's summary is expanded. Stored in `localStorage` by default.                                                                        |
| `actions`                                  | Host content in the summary card, such as a "run again" menu. A node, or a function of the report summary. It renders inside the reviewer's own intl provider. |
| `linkComponent`                            | The component used for links, such as a router's `Link`. Defaults to `<a>`.                                                                                    |
| `fullPageHref`                             | Where the "open full page" button goes when the reviewer is shown in a dialog.                                                                                 |
| `audioNote`                                | A note shown in the header when the report has playable audio.                                                                                                 |
| `compact`, `embedded`, `onClose`, `onBack` | Layout for showing the reviewer in a dialog or a side panel.                                                                                                   |

## Reports

`fetchReport` returns an envelope around a version 4 alignment report, the JSON
that `estie` writes with `--reports`:

```ts
type ReportEnvelope = {
  id: string
  createdAt: string
  description?: string | null
  latest: boolean
  report: ReportV4
  previousId?: string | null
}
```

- `id` is passed back to `fetchReport` and `fetchPreviousReport`, and keys the
  cache.
- `createdAt` is an ISO 8601 date. Reports don't record when they were made, so
  the host supplies it.
- `description` is a short line shown after the date, such as the engine and
  model the report was made with.
- `latest` says whether this is the newest report. Older reports show a notice
  and link back to the latest one.
- `previousId` is the report before this one. When it's set,
  `fetchPreviousReport` is called for its summary, and the summary links to it
  through `fetchReport(previousId)`.

## Audio references

The reviewer asks for audio with an `AudioRef`:

```ts
type AudioRef = { track: string; start: number; end?: number }
```

`track` is the name of one of the report's tracks (`report.tracks[].name`): the
file name, without folders, of an audio file the aligner was given. Guided
Navigation clips point at `Audio/<file name>`, and resolve to the same track.
`start` and `end` are seconds into that file.

`resolveAudio` returns the URL to play and an `offset`: where the track starts
in that URL's audio, in seconds. The player seeks to `offset + start`. Return
`offset: 0` when the URL is the track's own file, and the track's start time
when several tracks were cut from one longer file. Return `null` when a track
can't be played; the reviewer then hides its play controls.

`resolveAudio` is called again for every playback, so it can return a freshly
presigned URL.

Tracks are matched by file name alone, so two input files with the same name in
different folders can't be told apart.

## EPUB, GNP and audio files

For a book stored as an EPUB, a Guided Navigation Package (`.gnp`, from
`estie --out-format=gnp`) and the audio files the package was built from,
`createGnpHost` provides `fetchPublicationResource` and `resolveAudio`:

```ts
createGnpHost({
  ebook: ZipSource,
  gnp: ZipSource,
  audio: (track: string) => string | Promise<string>,
})

type ZipSource = string | (() => Promise<string>)
```

`ebook` and `gnp` are archive URLs. The reviewer reads entries with HTTP range
requests, so it fetches a few kilobytes of each archive per chapter, not the
whole file. When the server ignores `Range`, the archive is downloaded once
instead.

`audio` returns the URL of the input file named `track`. It's played with
`offset: 0`. For a book with one `.m4b`, it can ignore `track`.

The EPUB must be the one the package was built from, with the same element ids.
Browsers can seek in an `.m4b` only when the server supports range requests, and
the first play is faster when the file was written with its `moov` atom at the
start (`ffmpeg -movflags +faststart`).

`createZipReader(source)` is the archive reader on its own, for hosts that store
publications differently: it returns `(href) => Promise<Blob>`.

### S3 CORS

When the files are on S3 (or another origin than the page), the bucket must
allow range requests from the page and expose the headers the reader needs:

```json
[
  {
    "AllowedOrigins": ["https://admin.example.com"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["Range"],
    "ExposeHeaders": ["Content-Range", "Content-Length", "Accept-Ranges"],
    "MaxAgeSeconds": 3600
  }
]
```

Without `Content-Range` exposed, the reader can't see the archive's size and
downloads the whole file.

### Presigned URLs

A `ZipSource` can be a function. The reader calls it before every request, so it
can return a new presigned URL when the old one is about to expire. Cache the
URL and refresh it shortly before it expires; the reader makes several requests
per chapter:

```js
function presigned(endpoint) {
  let current = null
  return async () => {
    if (!current || current.expiresAt - Date.now() < 60_000) {
      const response = await fetch(endpoint)
      const { url, expiresAt } = await response.json()
      current = { url, expiresAt: Date.parse(expiresAt) }
    }
    return current.url
  }
}

createGnpHost({
  ebook: presigned("/books/1/presign?file=ebook"),
  gnp: presigned("/books/1/presign?file=gnp"),
  audio: presigned("/books/1/presign?file=audio"),
})
```

`audio` is called each time playback starts, so it can refresh the same way.

## Saving decisions

Reviewers can exclude chapters from alignment, include ones that were left out,
approve chapters, and exclude stretches of audio. These choices are an
`AlignmentDecisions` object:

```ts
type AlignmentDecisions = {
  chapters: Record<string, "excluded" | "included" | "approved">
  audio: { track: string; start: number | null; end: number | null }[]
}
```

`chapters` is keyed by the spine item's href in the report. An audio exclusion
with `start` and `end` both `null` excludes the whole track.

`fetchDecisions` loads the saved decisions, or `null` when there are none.
`saveDecisions` receives the whole object after each change and resolves to what
was stored. Store it as JSON next to the book, and pass it to the next alignment
run. Leave both out for a read-only reviewer.

From a Rails page, send the CSRF token with the save:

```js
const token = document.querySelector('meta[name="csrf-token"]').content

const saveDecisions = async (decisions) => {
  const response = await fetch("/books/1/alignment_decisions", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
    body: JSON.stringify(decisions),
  })
  if (!response.ok) throw new Error(`Saving failed with ${response.status}`)
  return response.json()
}
```

The reviewer shows how many changes are waiting for a new alignment run. Running
it is up to the host, through `actions` for instance.

## Styling

`style.css` is precompiled and scoped to the reviewer's root element
(`.st-alignment-reviewer`), so it leaves the rest of the page alone. Dialogs and
tooltips render inside the root too.

Set `--font-sans` and `--font-heading` on `.st-alignment-reviewer` to change its
fonts.

A host that builds with Tailwind CSS v4 can compile the reviewer's source itself
instead of loading `style.css`, by adding the package's `src` folder as an
`@source`. It then needs the same theme variables the reviewer's own
`src/style.css` defines.

## Translations

`locale` is `"en"` (the default), `"fr"` or `"nl"`. `messages` overrides any of
the reviewer's strings, by key, under the `AlignmentReport` and `Player`
namespaces:

```tsx
<AlignmentReviewer
  {...props}
  messages={{ AlignmentReport: { title: "Sync report" } }}
/>
```

Content passed through `actions` renders inside the reviewer's intl provider,
which holds only those two namespaces. A host whose actions use its own
translations should wrap them in its own provider.
