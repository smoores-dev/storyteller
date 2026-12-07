# @storyteller/alignment-reports

Types and pure functions for Storyteller alignment reports: the JSON the aligner
writes about how well each chapter's text matched the audio.

- `@storyteller/alignment-reports`: the version 4 report types (`ReportV4`),
  `assembleReport` for building one, and the chapter and audio exclusion rules
  (`AlignmentDecisions`, `chapterAligned`, `excludedByRule`).
- `@storyteller/alignment-reports/view`: `summarizeReport` and
  `buildReportView`, which grade a report and turn it into what a reviewer
  shows, with the reader's decisions applied.
- `@storyteller/alignment-reports/schema`: zod schemas for the summary and the
  view.
- `@storyteller/alignment-reports/chapter-audio`: per-sentence checks of a
  chapter's audio (pace, drift) from its transcription.

Everything here runs in Node.js and in browsers.
