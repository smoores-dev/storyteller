---
title: Data and Metadata
---

## What are the different kinds of data?

Storyteller handles many different kinds of data, and they are treated
differently.

### Intrinsic book data

This includes facts about your media like file size, audio file duration, codec,
bitrate, modification dates, and file locations. This is metadata read by
Storyteller when the files are imported or scanned.

This also includes _[Storyteller alignment metadata](vocabulary.md)_: last
alignment date, Storyteller version aligned with, and alignment engine. This
Storyteller-specific metadata is embedded into the readaloud file on creation,
but _not_ into the original source files.

While much of this information is displayed on the book details page, none of
these data are editable via the Storyteller interface.

### Editable book metadata

This generally comes from the source files and includes standard information
like title, author, publication date, language, etc. It can also include
information like narrators, other creators, tags, series, comments or
description. If you manage your books with other software, you may also have
many other fields — some of which you may have customized to your own
preferences.

To the best of our abilities, Storyteller strives to map its metadata choices as
closely as possible to what other consumer software recognizes for these fields.

This data is editable via the details panel. Additionally, certain fields may be
edited in a bulk fashion as well: select the books you want to change in the
library, then choose the field to edit from the bulk actions menu.

Storyteller's library management system imports book metadata from all source
files as well as writes changes into all three file formats when any field is
updated in the app.

If all three formats are imported at the same time, preference is given to the
metadata in the following order: (1) readaloud first, (2) EPUB, (3) audio
file(s). If any file has information that other files do not have, it will be
added to the correct field. How scans apply metadata from your files (skip,
merge or always override) is set under
[Metadata from files](./settings.md#metadata-from-files).

Currently, the metadata that is imported and accessible for editing includes:

- Title (and separate subtitle if it exists)
- Author(s)
- Narrator(s)
- Translator(s)
- Other creators (and their MARC relator roles)
- Publication Date
- Release Date (the audiobook's release date, which may differ from the original
  publication date)
- Language
- Page Count
- Subjects (aka Tags)
- Series and series index number (including multiple series)
- Comments/description
- Identifier: ISBN, ASIN, DOI, and Hardcover IDs are built in, but any
  identifier you want may be added.

![v3 book details](/img/v3-ferrante.png)

For an in-depth discussion of various facets of metadata, consider reading the
blog post
["By popular demand..."](../blog/20261003_by_popular_demand_how_i_organize_my_library.md).

### Library-specific metadata

This is metadata that is related to the library
([collections](./collections.md)) or to a particular book _and_ a
[particular user](./personal.md). User data includes personal shelves (smart and
static), reading status, personal reviews and ratings and most importantly to
Storyteller — position-sync. Syncable highlights, notes, and bookmarks are
coming soon! This data is shared between the server and the applications, _but
is never embedded in the files themselves_.

## How to edit metadata

When you click on a book cover thumbnail from any view, you will either be taken
to the full book details page, where you will see all metadata extracted from
the books, or a small side drawer will pop open. In either case, any field which
can be edited can be edited from this view. Additionally, many fields can be
edited directly without putting the entire book into edit mode.

It is important to understand that the metadata changes you make in Storyteller
are written back into the files themselves (the EPUB, the audiobook and the
readaloud), even if your books are referenced in place and managed by another
library management system. See [Import rules](./settings.md#import-rules) for
more information on how Storyteller handles your files.

![side-by-side details pane regular vs edit mode](/img/v3-edit-mode.png)

## How to import metadata and covers

Additionally, you can choose to import metadata directly from Audnexus (for
audiobooks) or Hardcover (for both audio and ebooks). And we access Hardcover
and Apple Books to help you find high quality covers.

A couple of things to know before you start:

- **Hardcover needs an API token.** Add yours under
  [Metadata providers](./settings.md#metadata-providers) in Settings. Until you
  do, the Hardcover panel will ask you for one.
- **Audnexus looks books up in one Audible store at a time.** Titles, narrators
  and release dates can differ between stores, so pick the store where your
  audiobook was bought.

![v3 Metadata search showing Audnexus pane](/img/v3-metadata-search.png)

Using our side-by-side panels you can select just the bits of metadata that you
want to add. With our cover search tool, you can find the exact correct image
for your asset — usually in a variety of sizes. If you can't find the exact
right image, we do have the ability to upload images from your device as well.

![v3 audio and ebook cover search](/img/v3-cover-search.png)
