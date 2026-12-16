---
title: Finding books
---

## Search

The quickest way to find a particular book is via the **search** bar on the
"Books" (or any collection) page. Searches from within a collection, shelf or
page will search within that collection, shelf, or page. Searches from All Books
will search all available books.

Search includes title, subtitle, creators (authors, narrators, translators,
etc.), series, and descriptions. It does not include tags, languages, dates,
shelves or collections.

![Search results for "Austen"](/img/v3-search-austen.png)

## Sort

You can also easily **sort** books based on a large variety of metadata
including title, creators (author/narrator), dates (added, aligned, publication,
last read), personal rating, page count, duration, file size, language, and
various bits of alignment data.

Sort order can be quickly toggled with an up-down arrow next to the sort type.
Changes to sort order are applied to the current window only. It does not
propagate to all views. However, it does persist for the current view until it
is changed again.

![v3 sort table view](/img/v3-sort-table.png)

This allows you to set one sort order for "Books" (most recently added) and a
different one for the library grouping Ratings (most recently read) and a third
for the collection "Pulitzer Prize winners" (publication date - ascending). For
each, when you set a sort order, it will persist until actively changed again,
then the new selection will be the default sort order for that view.

The exception to this behavior is [shelves](./shelves.md) which have a
preferred/default sort order which can be permanently set. For shelves, when you
navigate away, the preferred setting will be restored when you return to the
shelf. However, if a preferred sort order is not selected, shelves will behave
the same as any other view.

## Filter

Additionally, you can **filter** books by the same list of criteria that you can
sort by and a few more as well. There are a few ways to filter.

### Super quick

The library browser has drill down filters for the most common segmentations
including authors, narrators, translators, series, tags, publication year,
personal ratings, reading status, and format. Additionally, all library
collections that you have access to will be listed here. This bar is
[customizable](./customizing.md#customizing-the-library-browser), so that only
your preferred categories are visible. These library segmentations and
collections are essentially quick filters. Any additional filtering done will be
_in addition to_ these filters.

![Thumbnail library view showing all Cosmere books](/img/v3-facet-drill-down.png)

### Quick but _robust_

There is an expanded quick filter just below the search bar which contains even
more values and more complexity for how values and ranges are selected. This
includes an exclude function. By using these refinements, you can create very
complex shelves like:

- Sci fi books less than 150 pages
- Sci fi books that have readalouds
- both of the above _and_ from 2026
- all of the above _and_ on my TBR
- all of the above _and_ were not written by Ann Leckie
- all of the above _and_ are in the Library collection "Shane's favorite Sci Fi"

![Filter for short tbr sci-fi](/img/v3-filter-sci-fi-tbr-short.png)

Once you have a filter you like, you can save it as a shelf right from the
filter bar (or press `Opt(Alt)+Shift+S`).

Pretty amazing, right?? But there is more...
**[Advanced filtering and shelf creation](./shelves.md)** (`Shift+F`) is
available to all users to create any dynamic shelf they can imagine.

## Explore

Quick links to other books in a series or by the same author are available from
the details view for every book in the library. Additionally, if the media has
valid identifiers such as ISBN, Amazon ASIN (ebook), or Audible ASIN
(audiobook), quick links to several popular external resources are generated.
