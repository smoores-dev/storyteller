---
title: Quick Start
---

So you have Storyteller up and running for the first time. What now?

Generally, your Storyteller instance can be reached at http://localhost:8001 on
the server itself, or at the server's local IP address (such as
http://192.168.1.xxx:8001) from other devices on your network.

There are a few things you will want to do right off the bat before you import
even a single book.

## Creating an admin user

The first time you open Storyteller, you will be asked to create an admin
account. Enter your email, display name, username and password. This first
account is the administrator for your library and has full access to every
setting. Once it has been created, this page is no longer available and everyone
else signs in from the login page.

![Create admin user window showing email, full name, username, and password fields](/img/create-admin-user.png)

## Your empty library

When you open Storyteller for the first time you will see a collapsed library
browser on the left side and the homepage in the main window. The library
browser can be pinned so that it stays open at all times or it can open whenever
you hover over it to maximize your main window.

The home view can be customized in many ways to suit your personal preferences
once you begin adding and reading books.

![View of empty library showing a collapsed library viewer and an empty homepage](/img/empty-library.png)

Before you go any further though, you should take a look at some of the basic
settings and make decisions about how Storyteller is going to handle your files.
You can reach the Settings page by clicking the small gear at the bottom of the
left sidebar.

## Settings to review before importing your first book

### [Import rules](./settings.md#import-rules)

While you don't need to understand all of these settings right off the bat, a
few are worth deciding before your first import:

- **[Default import mode](./settings.md#default-import-mode)**: whether
  Storyteller leaves your files where they are, copies them, moves them or hard
  links them into its library.
- **[EPUB 2 conversion](./settings.md#epub-2-conversion)**: EPUB 2 files must be
  converted to EPUB 3 in order to be aligned. Choose whether the original is
  backed up, kept alongside the new file, replaced or skipped.
- **[Audiobook conversion](./settings.md)**: Audiobook files can be quite large
  and because they are generally just spoken voice often unnecessarily so.
  Consider letting Storyteller transcode the files for you on import. Choose
  whether the original is backed up, kept alongside the new file, replaced or
  skipped.
- **[Watch folders](./settings.md#folder-and-book-rules)**: if you want
  Storyteller to pick up new books automatically, set your watch folders here.

:::warning

Books that are not in a collection are visible to all users. If you plan to
share your library and there are books you do not want everyone to see, add them
to a [collection](./collections.md) rather than leaving them uncollected.

:::

### [Scanning](./settings.md#scanning)

If you use watch folders, decide how often Storyteller should scan for new,
changed, moved and missing files.

### [Metadata preferences](./settings.md#metadata)

Storyteller v3 now has metadata importers. Understanding how Storyteller handles
the metadata from your files and how it interacts with our importers can be
important for administrators who are particular about their files and/or their
metadata.

### [Default status](./settings.md#default-status)

If the library is for your use alone, you will want to set this according to
your own preferences. Are most of the books you are importing already read? Are
most unread? Would you prefer to decide later? This can be changed at any time.
_But_ whatever you select here will also be the default for any other users you
may add. If you know you will have more than one user, we recommend that you
choose "None (no status)" as the default status.

### [Alignment](./settings.md#alignment)

Assuming your plan is to immediately align an EPUB and an audiobook, selecting
your preferences for alignment can be useful. Storyteller defaults are going to
be great to start, but many users like to take a quick peek under the hood
before they get started.

:::tip

Alignment will use as much CPU and memory as Docker gives it, which by default
is everything on your system. If you run other services on the same machine,
consider [limiting the resources](./settings.md#limiting-resources) available to
Storyteller before your first alignment.

:::

### [Audio](./settings.md#audio)

Audiobooks are large, and Storyteller embeds a copy of the audio in every
readaloud it creates. Re-encoding with Opus can make your readalouds much
smaller with very little loss in quality. The codec you choose applies to
readalouds created after you change it, so it is worth deciding before you align
a large batch of books.

### [Readaloud](./settings.md#readaloud)

Choose where new readaloud files are saved: alongside the original EPUB with a
suffix, alongside it in a folder, in a custom folder or in Storyteller's
internal folder.

## If you plan to share your library

### [Identity](./settings.md#identity)

While not strictly necessary, if you have any intention of sharing your library
with others, you should fill out the information under Server → Identity. This
will make it so that your users can see your library name and/or icon and when
the invitation is created, they will have a URL that they can click to get
directly to your instance.

### [Email](./settings.md#email)

Storyteller uses email for invitations, password resets and send to Kindle.
Setting up outgoing email now means your users can receive their invitations and
reset their own passwords. We have instructions for
[Gmail](./settings.md#setting-up-gmail) and
[Proton Mail](./settings.md#setting-up-proton-mail).

## Back up your database

Turn on [scheduled backups](./settings.md#scheduled-backups) under Data &
backups so that your library, users and reading progress can be restored if
something goes wrong.

## Next steps

Once your settings are in place, you are ready to start building your library:

- [Add your first books](./adding.md)
- [Align them into readalouds](./aligning.md)
- [Invite your users](./settings.md#invites)
- [Get the Storyteller apps](./st-apps.md)
