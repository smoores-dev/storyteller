---
title: Personal Data
---

Much of the Storyteller data is specific to individual users. If you are not
sharing your library, it is only important to understand that none of the below
data is embedded into the media files.

If you are on a shared library, then it is important to understand that this
data is visible only to the individual user, not shared between users. (See
[Sharing your books](sharing.md) for instructions on how to share your library
with friends and family.)

This includes position-syncing, reading status, ratings and reviews, and
personal shelves.

## Position-syncing

The _raison d'être_ for Storyteller is position-syncing — both within a single
instance of a readaloud book where the audio and the text are kept in sync for
easy switching back and forth as well as between apps where your place can be
transmitted from one device to another (when the devices are both connected to
the server).

There are plans to use position-syncing data in the future to provide users with
personal reading statistics and reports.

## Reading status

Reading status is unique to each user.

By default, a book can be "Read", "Reading", "To read", or have no status at
all. Status is synced across all devices that have access to the server.

With v3, we have added a few additional functions to statuses.

1. You can **change the names** of the default statuses. This is a library-wide
   change made by a library admin. If you prefer "completed" or "finished" or
   "TBR" or "Currently Reading", you can do that now. To be sure, this solves
   the problem of "read" (action) and "read" (status) sitting right next to each
   other.

   ![the hero section showing the status "read" (past tense) next to the action "read" (present tense)](../blog/images/fortunate-fall.png)

   It is important to keep in mind, however, that the statuses "Read", "To Read"
   and "Reading" will always maintain their special qualities, so remember that
   — whatever you name them — they will always behave in the following ways:

   - Books marked with the **Reading** status are always shown in the _Currently
     Reading_ list at the top of the home page.
   - Books marked with the **To Read** status, or with no status at all, are
     automatically moved to **Reading** as soon as you make progress in them on
     any device. Books with any other status do not automatically move.
   - Books marked _Reading_ (or _To Read_, or with no status) are automatically
     moved to the **Read** status when 98% of the book has been completed.

2. With v3 you can now add **additional statuses**. This is, again, a
   library-wide setting, so if you would like a special status and are a guest
   on someone's server, talk to them about adding a status for you. Popular
   additional statuses include "Did not finish", "On pause", or "Not for me".
   The important thing to remember is that all statuses are **mutually
   exclusive**. A book can only have one status (or no status at all).

3. The ability to set a default status on import has always existed, but now you
   can set that default status to _none_ for a library that is shared with many
   people. Whatever library-wide status is selected, it becomes the default for
   all new users, but they can set the default status for themselves to be
   whatever they want.

   If you are running a personal server, you might rightly just want the three
   statuses and for anything new to come in as TBR. EZ PZ.

   But... if you are running a family server, I would suggest setting the
   default status to "none". Then your library is like a _real library_. Your
   family and friends can see the collection (whichever collections you allow
   them to see) of books and they can peruse the **Recently Added** list and add
   the books into whatever personal status works for them!

   ![the default setting in the web app](../blog/images/default-status.png)

4. You have always had the ability to change the status of any book on that
   book's details page, but we have **bulk actions** now, so you can change the
   status of a large number of books at the same time.

Once you have set statuses for books in the library, you can leverage those
statuses to create powerful smart shelves.

## Notes, highlights, bookmarks

Currently, notes, highlights and bookmarks live only on the device where they
are created and are not synced across devices. Preserving these across the
server is coming very soon.

## Ratings and reviews

The ability to keep track of your personal ratings and reviews is now possible
in v3. You can see below our unique multidimensional rating system which every
user can personalize to fit their particular rating criteria.

![multi-dimensional rating system and review](../blog/images/a-gorgeous-excitement.png)

## Personal shelves

Users can make [static shelves](./shelves.md), which are lists of books much
like collections. These shelves will only be visible to the individual users.
Perhaps you want to keep a list of all books someone recommended to you. Or
every book you read in college. Now, even if you do not have permission to make
collections, you can create a shelf that includes any book you have access to.

But the real star of personal curation is
[advanced filtering and smart shelf creation](./shelves.md). Advanced filtering
adds the ability to apply complex AND/OR functions as well as select some
popular quick filter functions.

---

## Privacy of your personal data

_It is important for every user to understand that their personal data is not
written into any of the media and is not viewable via the web or any of the apps
to any other users._ It is, however, viewable _to the owner_ via their access to
the underlying database. It is not currently exportable, but this is high on the
priority list.

In addition to personal curation, there are many aesthetic decisions that
individual users may make in order to maximize their enjoyment of Storyteller.
These can be set globally in [Preferences](./preferences.md).
