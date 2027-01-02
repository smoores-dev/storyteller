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

<!-- `NB: This whole section will need to be reworked when Thomas is ready.` -->

## Getting books into Storyteller

There are two main ways you can get books into Storyteller: one-off uploads and
watch folders. We highly recommend you use watch folders!

### Adding books via watch folders

Go to Settings > Files > Import Rules where you'll find this... lovely situation

![A settings screen showing all the import options to configure](/img/adding.png)

We are planning on improving this soon, so bear with us!

Let's ignore all the mess up top, and go alll the way to the bottom and press +

![](/img/adding-2.png)

Here you can find the folder you want to import

![](/img/add-import-rule-dialogue-top.png)

:::warning

If you are running Storyteller in Docker, this is the folder _inside_ the
container. If you are not seeing your book folder, please first add it to your
`volumes:` in Docker compose, eg

```yaml
volumes:
  - ./data:/data
  # additional folders
  - /Users/you/Documents/books:/books
```

In the screenshot above I put my book folders in `/data` as well because I felt
like it!

:::

As a sidenote before we go through all the options, let's talk about how your
folders should be organized!

### Organizing your watch folder

Storyteller tries to be relatively un-opinionated about how watch folders are
organized, but there is one very important rule:

**Every book needs to be in its own folder.**

Here is an example library folder, demonstrating the various ways to organize
files that Storyteller is able to understand:

```
/
  library/
    Mary Shelley/
      Frankenstein/
        Frankenstein.epub
    Mathilda/
      Mathilda.m4b
    Willy Wonka/
      Willy Wonka.epub
      Willy Wonka.mp3
    Moby Dick/
      Moby Dick (readaloud).epub
    Children's novels/
      The Adventures of Pinocchio/
        Pinocchio.epub
        audio/
          Track 001.mp3
          Track 002.mp3
          Track 003.mp3
          Track 004.mp3
          Track 005.mp3
```

Some important notes about the allowed structure:

- As mentioned above, each book must be in its own folder. This is true even
  when there is only one file for that book.
- Book files in the same folder will be matched and considered a single book.
  This is equivalent to uploading ebook and audiobook files together, as
  described above
- Audiobooks can have any number of files, and they can be either directly
  alongside the EPUB files or nested within another folder
- All formats (ebook, audiobook, and readaloud) are optional
- Book folders can be nested arbitrarily. They can be organized by genre or
  author, for example, or simply listed flat at the root of the directory.

### Watch folder options

![](/img/adding-watch-folder-options.png)

Okay it's a bit of an options-bananza here at the bottom, but they mirror the
default options above.

#### Default import mode

![](/img/adding-watch-import-options.png)

There are roughly two kind of import rules

1. Watch folders, which corresponds to the "Reference in place" option.
   Basically: Storyteller will just use these files for books. Use this unless
   you have good reason to do anything else.
2. Drop folders, which correspond to the "move" and "copy" modes. Basically,
   Storyteller will treat this folder as a source for moving files in its
   internal folder, either moving or copying them over (wow).

You may have noticed I didn't include "hard link" in the list above. That was
intentional! We are planning on deprecating it soon, so please don't use it.

#### EPUB 2 conversion

![](/img/adding-epub-2-conv.png)

Storyteller _only_ works with EPUB 3 files, a spec which was made effective in
2011!! This is partially because only EPUB 3 supports media overlays, which is
how we include the audio sync data. But also because it's not 16 years old!

Despite EPUB 2 being ancient, you may encounter such files in your library.
Storyteller won't read them directly, but we'll automatically upgrade them for
you. By default we'll create a backup of the epub 2 file and call it
`<file>_epub2.epub`, and use the original filename as the new EPUB 3. If for
some reason you'd prefer something else to happen, you can use one of the other
options.

#### Audiobook transcoding

![](/img/adding-audiobook-transcoding.png)

Audiobooks often come in either `.mp3` or `.m4b` containers, mostly in MPEG or
AAC encoding. These are not per se the most compact audioformats, and you can
save quite a lot of space by converting your audio to use a more efficient
codec, like OPUS. This sometimes save up to ~70% of space!

:::warn

Since Dolby, Fraunhofer, and Vectic have
[started an OPUS patent pool](https://www.opuspool.com/) to demand royalties of
devices capable of playing OPUS encoded media, some OEMs, like Boox (which many
people use as a Storyteller-compatible eINK tablet) have decided to remove OPUS
decoders from their devices.

In the new Storyteller Android apps we have manually incuded support for OPUS,
but do note that playing OPUS transcoded audiobooks on other Android devices not
through the Storyteller app may not work! This sucks, but little we can do about
it!

::::

Audio transcoding is a quite CPU intensive, so we'll do it when you import the
book if you configure it here. You'll be able to allocate more CPU cores to this
task here as well.

There is one case in which we _will_ transcode your audio, namely if you import
`.mp3` files with VBR (variable bit rate). If we detect these, we will convert
them to CBR (constant bit rate), which will increase their size a little, before
we put them in the readaloud. This is because doing accurate timed navigation
through a VBR mp3 is very tricky to impossible, which will look like the audio
and the text going out of sync.

You can also configure _how_ we deal with the transcoded file. If you want to
keep the original.

### Adding books via the web

Upload book.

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

<!-- `NB: Add screenshot of the Merge into dialog here.` -->

:::warning

Merging books cannot be undone.

:::

The assets folders for the books will be merged. If your books live in the
assets folder, the asset will be moved as well. If your assets live outside of
the assets folder, the asset will not move, just the Storyteller files will
move. Once this is done, the ebook and the audiobook are recognized as a single
"book", and alignment can proceed. Additionally, your most recent reading
position is kept, regardless of which of the media you were using.
