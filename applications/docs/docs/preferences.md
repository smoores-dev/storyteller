---
title: Personal Preferences
---

In addition to [Settings](./settings.md), Storyteller v3 has many preferences
that each user can select to personalize their Storyteller web environment. Here
we will briefly run through them.

All personal preferences will apply to any device on which the web interface is
opened. There are not currently any preferences on the preference pages which
are device- or browser-specific.

## Account

There are a few account settings which each user can control.

### Profile

First are each user's account details, where they can change their username,
email, name, and password.

After your initial login, you can change your email address or any other data to
whatever you want.

Currently, your name is only shown to you (and to those that have user
management privileges). But be aware that eventually, we plan to have some micro
community functions with Storyteller, and your name and username may then be
visible to others on the server. Your email address and password will never be
exposed.

If your library admin has set up [single sign-on](./tut-oauth.md), you will also
see a **Linked accounts** section. Here you can link your Storyteller account to
one of those providers so that you can sign in with it, or unlink an account you
no longer want to use.

![Screenshot of personal preferences profile page](/img/v3-prefs-profile.png)

### Devices & tokens

Storyteller makes it easy to **pair** your handheld devices with the web server.
Instead of typing in your server address, username and password, you can sign in
to the Storyteller app on your phone or tablet by scanning a QR code.

Additionally, you can easily send any plain EPUB in the library to your
**Kindle** (or someone else's Kindle if you have their Kindle email address) if
your admin has set up email sending on the server. You can save as many Kindle
email addresses as you like, give each one a name (such as "Paperwhite") and
choose which one is your default.

Be aware that Kindle books will not be sent from _your_ email address, but
rather from the library's address as set by a Storyteller administrator. Amazon
will only deliver books from approved senders, so you must add the library's
address (shown on this page) to the approved senders in your Amazon account,
under Personal document settings. If you skip this step, your books will never
arrive.

And last, you can add **API tokens** on this page to use in
[OPDS readers](./opds.md), scripts and other apps instead of your password. When
you create a token, you choose its access level:

- **Reading**: browse, download and sync progress. This is the one to use for
  OPDS readers.
- **Full access**: can do everything your account can, except change how you
  sign in or manage tokens.

You can also choose when the token expires: after 7 days, 30 days, 90 days, 1
year, or never. Copy your token as soon as it is created, because you won't be
able to see it again. You can revoke a token at any time, and anything using it
will be signed out.

![Screenshot of personal preferences devices page](/img/v3-prefs-devices.png)

## Personalization

### General

At this time, the only setting on the General preferences page is language
preference. Currently, you may choose English, French, Dutch, or system default.

We welcome any contributors that are interested in helping us add more languages
to this list!

![Screenshot of personal preferences general page](/img/v3-prefs-general.png)

### Appearance

In the Appearance tab, you can make several selections to customize the general
look and feel of the Storyteller web interface.

#### Accent & shell

The accent color is completely customizable with several pre-selected choices
that are a lovely complement to the warm and cozy vibes that Storyteller has in
both light and dark mode. But you may also choose any color you desire. The
accent color is used for buttons, highlights and the sidebar.

Additionally, in light mode there are two options for the shell, which is the
primary left sidebar. **Paper** gives you a light sidebar with a nice cohesive
spa feel and **Spine** gives you a dark sidebar with a nice, sharp contrast
between your primary navigation and your library. Spine is showcased in the
image below.

Eventually, we plan to add the ability to do some CSS customization, so the
library can be modified to whatever your personal aesthetic may be!

![Screenshot of personal preferences appearance page](/img/v3-prefs-appearance.png)

#### Colorfulness

One of the design features we are most proud of is our extraction of dominant
cover colors to create a nice background mat around every book. Since
Storyteller holds ebooks, audiobooks and readaloud books all together without
discrimination, we wanted a way to smooth over the somewhat snaggletooth
appearance a truly mixed library can have.

We accomplish this by extracting a dominant or complementary color out of the
cover art and using it to create a mat behind every single book!

We **_love_** it! That said, if you do _not_ love it, you can set this to
minimal, and your library will instantly look like the image below instead. This
is also a great setting if you primarily view your webserver on a paper-like
device.

![View of the library with minimal colorfulness.](/img/v3-library-minimal.png)

#### Motion

The last settings on the Appearance page are for controlling motion. You can
turn off **layout animations** so that panels snap into place instantly, and you
can separately turn off the **slide** when the detail panel opens so that it
appears at full width right away. (Dragging the edge of the panel will still
animate.)

Again, you are most likely to want to turn these off for paper-like devices, but
some people just prefer that things snap into place. If that is you, we got you!

### Books

The last section in personal preferences relates to the presentation and
behavior of your books in the library, your personal preferences for ratings,
and your personal selection for the default status for new books.

#### Grid display

First up is the myriad ways your books may be displayed in the library.

![Screenshot of personal preferences books page showing book display options](/img/v3-prefs-books-display.png)

Some people are audiobook forward, some people really just want to see the ebook
cover, and some like to see the classic Storyteller dual cover thumbnail when it
is available. You can also choose the **card size**, from smallest to largest.
Smaller cards fit more books in each row.

Additionally, you can select how you want odd-shaped covers to be handled. There
are four options: **true size**, **stretch**, **zoom to fill** and **fit with
backdrop**. True size keeps each cover's own shape, so it is only available when
covers sit inside the card. Below, I will show a few examples of the different
ways this might look.

First up is the result for choosing **_ebook only_** for cover display and
**_fit with backdrop_** for odd-shaped cover handling.

![Image showing the result of choosing ebook only for cover display and fit with backdrop for odd-shaped cover handling.](/img/v3-display-ebook-fit.png)

Note that:

- all covers are in their native proportion. _Dune Messiah_ is quite thin, and
  _African American Folktales_ and _Dracula Daily_ are quite fat. Regardless of
  the cover height to width ratio, there is no distortion in the cover image.
- books _without_ ebooks (_Exoplanet_) just show the audiobook cover
- _Intermezzo_ and _Dune Messiah_ still show the badge in the upper right corner
  to indicate that a readaloud is present. (It is quite pale in this image as I
  have colorfulness set to minimal.)

Next is the result of choosing **_audiobook only_** for cover display and
**_zoom to fill_** for odd-shaped cover handling. When you select zoom to fill,
every cover will fill the entire thumbnail space.

![Image showing the result of choosing audiobook only for cover display and zoom to fill for odd-shaped cover handling.](/img/v3-display-audiobook-zoom.png)

In this case you can see that books without audio have had their ebook cover
zoomed to fill the available space. For some books (_Dracula Daily_ and _African
American Folktales_), this is hardly noticeable. For others, it is more obvious
(_A Novel Bookstore_ and _On the Calculation of Volume_). In particular, with
_zoom to fill_, you do see that some of the covers are not visible. For example,
the "S" and the "y" in Sally Rooney's name are cut off. But generally this can
still give a very pleasing result.

For books where there are both audiobook and ebook covers, the cover shown is
the audiobook. For many books, this is an imperceptible choice. _Intermezzo_ has
ebook and audiobook covers that are virtually the same. But for _Dune Messiah_
and _Stranger in My Own Land_, it is very clear that the cover presented goes
with the audiobook.

And last is a view where _both covers_ and _stretch_ for odd-shaped covers has
been selected.

![Image showing the result of choosing display both covers for cover display and stretch for odd-shaped cover handling.](/img/v3-display-readaloud-stretch.png)

With this selection, you can tell at a glance which books are ebook or audiobook
only _and_ determine which matched books are aligned by both the presence or
absence of the Storyteller badge and — if you have selected _Tilted when
unsynced_ for Double cover style — by the tilted covers (_Stranger in My Own
Land_).

_Stretch_ as the way to handle odd-shaped covers provides a nice balance of
being able to see the full cover and giving you a nice, neat appearance. _Dune
Messiah_ is a bit thicker than it really is, and _Dracula Daily_ is a bit
slimmer, but in both cases, the full cover is visible and easy to read.

Storyteller has so many lovely options for tweaking the presentation of your
books in your library. These are just a few examples of the choices you can
make.

#### Opening books

As a default, clicking a book cover opens the book details in a right-sided
drawer, but if you prefer them to open as a full page, you can change that here.
Currently, this only applies to the homepage. In the library's grid and list
views, clicking a book always opens the drawer. Either way, the full book page
is always just one more click away.

#### Details display

The Storyteller details drawer can present your readaloud (or paired media)
books in one of two ways. It can show a flat cover, which follows whatever you
chose for cover display in the grid, or you can have dynamically sized 3D covers
which can be rotated and viewed from any side. This is _fun and addicting_!

You can select the starting view for the audiobook and the ebook independently:
cover, spine, pages, back or hover. Just click the book in the preview to change
it. But regardless of your default, you can spin them around however you want in
the details drawer or page!

<video alt="A video showing the 3d covers rotating when you click them" src="/img/v3-3d-books.mp4" controls ></video>

The back features the publication date and a bit of the description, and for
even more fun, you can see that the book thickness and number of "CDs" is
relative to the length of the book!

![Image showing width of Wind and Truth and back of CD case](/img/ve-3d-book.png)

#### Ratings

Storyteller now lets you keep track of your personal ratings and add your
personal review. I am optimistic that one day we will be able to sync this data
with Hardcover at least, and maybe someday with Goodreads and/or The StoryGraph
as well.

Regardless, what we do have that no one else has is our multi-dimensional
scoring system which was adapted from
[this BookTok creator's personal rating system](https://www.tiktok.com/@bookgabber/video/7579768390781340983).
Thomas created an extremely cool version of it right in Storyteller.

Each book can be scored from 0 to 5 on every dimension, and the average of those
scores becomes the book's rating. When you have that book where you just can't
decide what the score is, the multi-dimensional scoring can really help! And you
can customize the dimensions (and even the number of dimensions) however you
want.

You can also choose whether you want to see stars or hearts, because why not? It
is the Storyteller whimsical way.

![Screenshot of personal preferences books page showing ratings settings](/img/v3-prefs-books-ratings.png)

#### Default status

The last personal preference available is what you want the default status to be
when new books are added to the library. The default is to match the default
status selected by the library admin(s).

You may choose to leave your default status to match the default status for the
library, or you may choose a different status, or even choose no status at all
so that you can peruse new additions to the library and actively sort them to
whichever status you want.

Statuses themselves are set at the library level, so if there is a status you
really want that is not available, talk it over with a library admin.

![Screenshot of personal preferences books page showing default status selection](/img/v3-prefs-books-status.png)
