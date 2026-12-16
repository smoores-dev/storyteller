---
title: Aligning Books
---

Storyteller's raison d'être is aligning ebooks and audiobooks.
[The algorithm](./the-algorithm.md) that underpins the entire operation has
evolved from a simple python script to this amazing suite of front- and back-end
tools for enjoying your books. But at its root, aligning books is where
Storyteller is peerless.

## Requirements

In order to produce an aligned book, Storyteller needs three things:

1. An **EPUB book**. EPUB is an open file format for ebooks, and most online
   book stores will provide EPUB files for their books, though many
   unfortunately still use DRM ("Digital Rights Management"). Storyteller
   _cannot_ work with books that are locked with DRM. ACSM files, AZW4 files,
   Mobipocket files, Apple Fairplay encrypted EPUBs, etc., will not work with
   Storyteller.
2. An **audiobook**. This can either be provided as any number of MP4, M4A, M4B,
   or MP3 files, or any number of ZIP archives of files of those types. If
   providing multiple files, it's best to ensure that they're alphanumerically
   ordered. Again, these files must not be protected by DRM; Storyteller cannot
   process or strip DRM-protected files.
3. For these files to be **paired** as a set and identified as a single "book".
   If you upload them together, or have them in the same folder in a watch
   folder, Storyteller does this for you automatically. If not, you can
   [match them together](adding.md#matching-books-after-the-fact) via the web
   server.

---

## Preparing books for alignment

If you import both the ebook and the audiobook at the same time via the web
interface or auto-import them in the same folder, they will appear as a single
item in the library represented with a dual thumbnail.

![Two sets of books showing aligned vs unaligned status](/img/v3-aligned-v-unaligned.png)

If they are imported at different times, you will need to match them together
first. For detailed instructions on
[matching books](./adding.md#matching-books-after-the-fact), revisit the adding
books page.

## Aligning

Once you have a matching ebook and audiobook properly paired in Storyteller, you
can align the text and the audio. This can be done via two routes: on the
details page (just click the "Create readaloud" button) or via bulk actions
(select "begin processing"). They both perform the same function.

## Once a book is successfully aligned

- The readaloud book will be preferentially downloaded to mobile devices for
  both reading and listening, although you can force select either the EPUB
  and/or audiobook if you want.
- The readaloud icon will appear in the nook created by the dual thumbnail and a
  book report is generated which gives you significant insight into the health
  of your alignment.
- If you are not happy with the alignment (after looking at the book report),
  you can **reprocess the book using cached files** or you can **delete the
  cache and reprocess from source files**.
- If you are happy with your alignment, you may choose to **delete cached
  files** if you are short on space. If it is your preference for Storyteller to
  have only the aligned books, you can even **delete source and cache files**,
  but be sure you have a backup of your source files before choosing this
  option!

---

## Speeding up the alignment process

Storyteller can run entirely on your hardware, which means the length of the
alignment process will vary depending on your hardware. Most of the processing
time is made up of the automated transcription of the audiobook, which is a very
resource-intensive task.

This will go faster if you have faster CPU cores, more CPU cores, or a
compatible GPU.

:::info[Offloading your transcription]

If you have a CUDA- or ROCm-capable GPU, and would like to use that rather than
your CPU for transcription, check out the
[GPU acceleration tutorial](./gpu.mdx).

You may also want to offload the transcription task to a different machine
entirely. Check out the [offloading transcription](./tut-offloading.mdx)
tutorial for more information.

:::

### [Limiting resources](./settings.md#limiting-resources)

Please note that the transcription task will use as many CPU cores and as much
RAM as is available, and Docker will give it access to all of the resources on
your system.
[Instructions for how to limit this](./settings.md#limiting-resources) can be
found on the settings page.

## [Storyteller Book Reports](./reports.md)

Once a book is aligned, you can review the quality of the alignment in very fine
detail and do some basic remediation to the alignment at times to improve it.

The [Book Report](./reports.md) breaks down every chapter that was aligned and
shows you how many sentences in each chapter successfully matched. Using this
report, you can troubleshoot most basic alignment problems.

![v3 Book Report showing poorly aligned section](/img/v3-alignment-report.png)
