---
title: Customizing your web library
---

There are several ways to customize your web library. Several of them can be
found in [Personal Preferences](./preferences.md#appearance) but many of them
are controlled directly from the primary interface.

## Customizing the app theme

You can control the currently displayed theme from the bottom of the library
browser or you can cycle through them with `Cmd(Ctrl)+Shift+L`.

Eventually, we hope to provide the ability to modify the CSS to give you even
more control over the look and feel of your Storyteller server.

![Web view theme toggle](/img/v3-customizing-theme.png)

## Customizing the library browser

The library browser (the primary sidebar on the left side of the web interface)
is your primary means for navigating around the Storyteller server.

You can pin the library browser to an open state with `Cmd(Ctrl)+B`.

![Toggle for pinning the library browser open](/img/v3-customizing-pin-tag-browser.png)

You have significant control over what appears in the library browser.

When you first open Storyteller, you will see the following in the library
browser:

### Top level

- **[Home](#customizing-the-homepage)** shows the Storyteller home page which is
  also quite customizable.
- **[Books](#customizing-the-library-display-options)** shows all the books
  visible to the currently logged in user. The All Books page remembers the last
  sort order selected when you return. The default order is sorted by date added
  with most recent additions first.
- **[Book Reports](./reports.md)** takes you to the specialized Book Reports to
  evaluate alignment quality (if the user has the appropriate permissions)

### Library facet browser

In the native state, the Library section shows the library facets that people
most commonly want to quickly filter by. These include:

- Authors
- Narrators
- Series
- Tags: eventually tags will be renamed _subjects_
- Year: original publication year (or whatever is listed in publication date
  metadata)
- Rating: 0 - 5 scale with non-integer rounding, currently personal ratings
  only; we will be adding community ratings facet soon
- Status: To Read, Reading, Read, Others (added by admins)
- Format: Has ebook, Has audiobook, Has readaloud, Ebook only, Audiobook only,
  Readaloud only, Missing readaloud, Missing files, No media

The following facets also exist but are hidden by default since they are less
commonly used:

- Translators: very useful if you frequently align translated classics
- Language: useful for significantly multi-lingual libraries. Identifying the
  primary language for your books can significantly improve alignment. Even
  subtle differences between en-US and en-GB can create differences in your
  alignment. _(Coming soon.)_
- Identifier: ISBN, ASIN, DOI, etc. These create direct links to the page for
  each book on the appropriate website

![Library facets](/img/v3-customizing-library-facets.png)

### Collections and shelves

Sections for both [collections](./collections.md) and [shelves](./shelves.md)
will appear below the facet browser. If there are no collections or shelves,
they will not appear, so at least one must be created to see these sections.
There is more information on each of these later in these documents. This
section focuses only on how they appear in the library browser and the homepage.

Both Collections and Shelves will appear in the library browser when there is at
least one of them. However, the most important thing to understand here is that
there is some fluidity allowed in how you build your library browser.

For _all_ items - Main (Home/Books/Reports), Library Facets, Collections, and
Shelves — they have an origin location, but can be moved around and added to
sections of your own choosing.

For instance, if you want to capture all your admin items into one subfolder,
you might create a section called `Librarian Things`. You could move Book
Reports here and a subset of collections and shelves that are relevant to
library maintenance.

![Librarian Things library browser section](/img/v3-customizing-librarian-things.png)

Or you may be a non-admin and choose to hide some collections that are not of
interest to you. Regardless of where you move your collections and shelves to —
or if you have chosen to hide them completely from the library browser — you can
get to the full list of either by hovering over the number of collections or
shelves in the section divider and choosing **See all collections** or **See all
shelves**.

![Showing second side drawer for shelves](/img/v3-customizing-shelves-second-side-drawer.png)

Be aware that if you hide all collections or shelves, the section will also be
hidden and can only be retrieved by customizing the library browser.

### Customize sidebar

To rearrange the library browser, choose **Customize sidebar**. In the **Edit
sidebar** window you can:

- drag items to reorder them, or move them into a different section
- create a **new section** of your own, and move or remove sections
- hide an item by dragging it into **Hidden items**, or hide a whole section
- add collections and shelves, or create a new shelf
- jump to **Customize homepage**

Items and sections you have hidden are listed at the bottom of the window, so
you can always bring them back.

You can also make some changes right from the library browser without opening
the window. Each item has a menu with **Remove from sidebar**, and the
Collections and Shelves sections have options to **Hide all collections** or
**Hide all shelves**.

![Customizing the library browser](/img/v3-customizing-sidebar.png)

## Customizing the homepage

The homepage can be optimized to show the sections, collections and shelves you
care about most. Click **Customize** in the top right corner of the homepage to
add, remove and reorder its sections.

![Customizing homepage options](/img/v3-customizing-homepage.png)

The sections you can add are:

- **Where You Left Off**: highlights the book you most recently read, with
  buttons to jump right back in
- **Stats**: a summary of your library, including how many books are in
  progress, how many you have finished this year and how many are in the library
- **Currently Reading**: books with the _Reading_ status
- **Next Up in Series**: the next unread book in each series you have started
- **Recently Added**: the newest books in the library
- **Get Started**: quick actions to upload or import a book, create a shelf and
  set up import rules
- **Custom shelves**: any of your [shelves](./shelves.md). You can also create a
  new shelf right from the Customize window.

Each section on the homepage also has its own menu. From there you can hide the
section, and for shelves you can edit or delete the shelf. Deleting a shelf
removes the shelf only. All of its books remain in your library.

Hidden sections are listed in the Customize window, so you can add them back at
any time. This includes the Get Started section once you have dismissed it.

## Customizing the library display options

In addition to the global appearance settings, some quick change settings can be
accessed directly from the library view.

![Library display options](/img/v3-customizing-display-options.png)

### Layout and view

The most important control available is to quickly toggle between a **Grid**
layout of your library which is ideal for admiring your glorious collection and
selecting your next great read and the **List** layout which is the work horse
you need when managing a large collection of books to make sure that all your
metadata is in order.

Each layout has two views. In Grid, you can choose **Cards** or **Covers only**.
In List, you can choose **Rows** or **Table**.

![Customizing Thumbnail view](/img/v3-customizing-thumbnail-view.png)

![Library table view](/img/v3-customizing-table-view.png)

### Colors

Gives you the option to quickly switch from colorful to minimal without going to
the settings.

### Badges

Depending on whether you prefer a zen look or high-density information, many
badges can be turned on or off to suit your style. Current badges include
readaloud icon (to show that books are aligned), processing icon (to show you
processing progress), and missing files (to alert you to a files issue).

### Grid and list options

When **Grid** is selected for layout, four refinements are available:

- **Cover type**: double cover, ebook cover or audiobook cover
- **Cover fit**: how odd-shaped covers are handled
- **Card size**: from extra small to extra large
- **Card spacing**: compact, cozy or spacious

Cover type and cover fit are the same controls that you have in
[Preferences → Books](./preferences.md#grid-display), here so you can change
them quickly. Card size and card spacing give you fine-grained control of the
size and spacing of the thumbnails and cards.

When **List** is selected, the only option is to show or hide the book
**thumbnails**. Hiding them provides much more information density on the
screen.

![Table without thumbnails](/img/v3-customizing-table.png)

### Show on item

When in grid view and you choose the card style, you have a lot of control over
what is showing. The default style is **Auto**, which always shows the title but
also shows whatever field is currently being used for sorting.

If, however, you have particular fields that you always want to see, you can
choose any of the fields under **More fields** to show them under the
thumbnails.

![Showing custom facets under the thumbnails](/img/v3-customizing-show-facets.png)

## Keyboard shortcuts

There are several other keyboard controls worth noting here.

|               Shortcut               |                                                                                          What it does                                                                                           |
| :----------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
|             **General**              |                                                                                                                                                                                                 |
|            `Cmd(Ctrl)+K`             |                                                                                  Open or close command search                                                                                   |
|            `Cmd(Ctrl)+B`             |                                                                                   Toggle the library browser                                                                                    |
|         `Cmd(Ctrl)+Shift+L`          |                                                                               Cycle theme (dark → system → light)                                                                               |
| `Opt(Alt)+0` then `Opt(Alt)+1`, etc. |                                                            Go to that numbered library browser item (hold `Opt(Alt)` to see numbers)                                                            |
|              `Shift+A`               |                                                                                     Open the Add Book menu                                                                                      |
|                 `/`                  |                                                                        Focus search (book lists, settings, preferences)                                                                         |
|                `Esc`                 |                                                                 Back out one step: stop editing → clear selection → close panel                                                                 |
|            **Book lists**            |                                                                                                                                                                                                 |
|                 `F`                  |                                                                                      Open the filter menu                                                                                       |
|              `Shift+F`               |                                                                                     Toggle advanced filters                                                                                     |
|                 `S`                  |                                                                                       Flip sort direction                                                                                       |
|              `Shift+S`               |                                                                                       Open the sort menu                                                                                        |
|              `Shift+D`               |                                                                                      Open display options                                                                                       |
|          `Opt(Alt)+Shift+S`          |                                                                                     Save filters as a shelf                                                                                     |
|                 `G`                  |                                                                                    Focus the book collection                                                                                    |
|              **Books**               |                                                                                                                                                                                                 |
|                 `O`                  |                                                                              Open the full page (from side panel)                                                                               |
|                 `E`                  |                                                             **Side panel:** toggle editing<br>**Full page:** open the actions menu                                                              |
|                 `M`                  |                                                                             Open the actions menu (side panel only)                                                                             |
|        `Shift+←` / `Shift+→`         |                                                           **Side panel:** previous / next book<br>**Full page:** `Shift+←` goes back                                                            |
|          `Cmd(Ctrl)+Enter`           |                                                                                           Save edits                                                                                            |
|              **Reader**              |                                                                                                                                                                                                 |
|               `Space`                |                                                                                          Play / pause                                                                                           |
|              `←` / `→`               |                                                         **With audio:** previous / next fragment<br>**Text only:** previous / next page                                                         |
|        `Shift+←` / `Shift+→`         |                                                                                Previous / next page (with audio)                                                                                |
|              `,` / `.`               |                                                                                  Slow down / speed up by 0.25×                                                                                  |
|                 `F`                  |                                                                                        Toggle fullscreen                                                                                        |
|                `Esc`                 |                                                                                   Bring back hidden controls                                                                                    |
|  **With a click, Enter or scroll**   |                                                                                                                                                                                                 |
|            `Shift`+click             | **Books and library browser items:** select a range<br>**Delete:** skip the confirmation<br>**Processing actions:** start without the dialog<br>**Send to Kindle:** send to the default address |
|            `Shift+Enter`             |                                                              Open a command search result the other way (side panel or full page)                                                               |
|          `Cmd(Ctrl)`+scroll          |                                                                                 Zoom the alignment report reel                                                                                  |
