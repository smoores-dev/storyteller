---
title: Adding Books
---

Before you can [align books](aligning.md), you have to get them in the library!
Storyteller allows you to add ebooks in the EPUB format and audiobooks as M4B,
M4A, MP3 or other audio files (individual files, folders of files or a zip
archive). You can upload just the audiobook, just the ebook, or upload them as a
matched pair.

If you import both versions at the same time or auto-import them in the same
folder, they will appear as a single item in the library represented with a dual
thumbnail. By default, matched books that haven't been aligned yet appear
tilted, as seen below for _The Man Who Read Books_. You can turn this off in
[Preferences](./preferences.md#grid-display). After alignment or if you import a
readaloud book, it is represented by the presence of the readaloud icon in the
upper right nook between the two covers and (with the default style) the books
appear stacked straight as represented by _Crooked Cross_ below.

![Two sets of books showing aligned vs unaligned status](/img/v3-aligned-v-unaligned.png)

---

`NB: This whole section will need to be reworked when Thomas is ready.`

## Getting books into Storyteller

### Adding books via watch folders

### Adding books via the web

## Telling Storyteller how to manage books

---

## Matching books after the fact

If your ebook and audiobook are imported at different times and/or into
different folders, you will need to match them together in Storyteller first. We
do not have a way to automatically match ebooks and audiobooks at this time. To
avoid having to match them by hand, import both files together or put them in
the same folder before a scan.

Matching books is valuable even if you do not want to align them as it gives you
one place to update metadata for the book and keep track of your reading.

![Viewing multiple copies of Dracula](/img/v3-dracula-merge.png)

To match two books, select them via the bulk actions function and choose "Merge
books". You will then be asked which book to **merge into**. The other selected
books are merged into that one and then deleted, so choose the book whose
metadata you want to keep.

`NB: Add screenshot of the Merge into dialog here.`

:::warning

Merging books cannot be undone.

:::

The assets folders for the books will be merged. If your books live in the
assets folder, the asset will be moved as well. If your assets live outside of
the assets folder, the asset will not move, just the Storyteller files will
move. Once this is done, the ebook and the audiobook are recognized as a single
"book", and alignment can proceed. Additionally, your most recent reading
position is kept, regardless of which of the media you were using.
