---
title: How it works
---

This is a deeper look at how Storyteller aligns audiobooks and ebooks. You don't
need to know this to use Storyteller; it's here for anyone interested in the
pipeline.

## The algorithm

At the core of Storyteller is forced alignment: given an audiobook and an EPUB,
Storyteller produces a new EPUB with guided narration support. The process has
three main stages.

### 1. CTC emissions

Storyteller runs a CTC model over the audiobook and produces frame-level
character probability distributions, called emissions. These emissions are the
audio representation used by the aligner. They can be generated locally or by an
[estie server](./tut-offloading.mdx).

### 2. EPUB markup

Sentences are wrapped in elements with unique IDs so Media Overlays can refer to
them. At word granularity, words are wrapped as well. Existing EPUB markup is
preserved where possible.

### 3. Forced alignment

The aligner searches the emissions for text matches and uses frame-level CTC
forced alignment to determine sentence timestamps. It handles audio-only gaps,
interpolates missing sentence timings, and can mark sentences the narrator did
not read. The resulting time ranges are written as SMIL Media Overlays in the
output EPUB.

## Source map

The current implementation lives in:

- `libraries/align/src/emit/`: emissions generation and caching.
- `libraries/align/src/align/ctc/`: CTC search, alignment, and reports.
- `libraries/align/src/markup/`: EPUB parsing and markup.
- `libraries/ghost-story/src/emission/`: model loading and emission primitives.
- `applications/estie/`: the CLI and emissions server.

See the [estie documentation](/libraries/estie) for commands and server setup.
