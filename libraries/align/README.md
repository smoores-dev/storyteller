# @storyteller/align

A library for forced alignment of audiobooks and EPUBs to produce Media
Overlays, Readium Guided Navigation Packages, emissions, and alignment reports.

## Installation

```sh
npm install @storyteller/align
```

Node.js 24 or newer is required. `ffmpeg` and `ffprobe` must be available on
`PATH` for audio processing and emissions.

## Usage

The main entry point exports the alignment pipeline and its building blocks:

```ts
import {
  ctcAlign,
  emit,
  markup,
  snapshotCtcAlignment,
} from "@storyteller/align"
import * as readium from "@storyteller/align/readium"
import type * as report from "@storyteller/align/report"
```

Additional entry points expose audiobook processing, emissions, exclusions, and
Readium helpers:

```ts
import { processAudiobook } from "@storyteller/align/process"
import type { EmissionTimings } from "@storyteller/align/emissions"
import { decide } from "@storyteller/align/exclusions"
```

The CLI and standalone Single Executable Application are published separately as
[`estie`](../../applications/estie/README.md).

## Development

This package lives in the
[Storyteller monorepo](https://gitlab.com/storyteller-platform/storyteller). See
the
[development guides](https://storyteller-platform.dev/docs/category/development)
for setup and contribution instructions.
