# Welcome to Storyteller

<p align="center">
  <img src="/img/st-logo.png" alt="Storyteller logo of bright orange and yellow campfire with stone campfire circle" style="max-width: 300px;">
</p>

**Storyteller** is a self-hosted platform for creating, reading, and managing
ebooks with _guided narration_ across all your devices.

Guided narration — also called "immersive reading" — is similar to Amazon's
WhisperSync where the text of your ebook is aligned _and highlighted_ with the
spoken sentences in your matching audiobook. The two progress together, so you
are always in the same place! In Storyteller, we call these aligned books
**readalouds**.

<details>
    <summary>What does alignment mean?</summary>

The process that Storyteller uses to line up the text of your ebook with the
audio of your audiobook belongs to a category of algorithms called "forced
alignment." We call a book that Storyteller has processed "aligned," and the
process itself "alignment."

</details>

Storyteller is made up of two components: the server and the apps. Together,
these allow you to take DRM-free audiobooks and ebooks that you own and align
the audio and text, so that you can read or listen to (or both!) the resulting
aligned books anywhere, any time on virtually any device.

<details>
    <summary>What is DRM?</summary>

DRM ("Digital Rights Management") is a category of software that attempts to
limit access to digital goods. iTunes used to use DRM for music bought through
the iTunes store; the MP3 files that users downloaded from iTunes could _only_
be played on their Apple devices. In the book publishing world, the most common
DRM schemes are from Adobe, Amazon, and Apple.

</details>

---

## Who is Storyteller for?

Storyteller is for anyone who wants personal control of their owned media and to
be able to enjoy their books any way they want whenever they want, and wherever
they want.

### Read, listen to, or read-listen to all of your books

- [**Native apps**](./st-apps.md) switch seamlessly between listening to the
  audio performance and reading the text without losing your place, or, if you
  like, you can read and listen at the same time on virtually any device.
  _Android_ and _iOS_ apps support Android Auto and Apple CarPlay along with
  widget support!

  |                  v3 iOS homepage                  |                     v3 iOS Reader with underline                      |                       v3 iOS widgets                        |
  | :-----------------------------------------------: | :-------------------------------------------------------------------: | :---------------------------------------------------------: |
  | ![v3 iOS homepage on phone](/img/v3-ios-home.png) | ![v3 Reader showcasing underline style](/img/v3-reader-underline.png) | ![v3 iOS large and medium widgets](/img/v3-ios-widgets.png) |

- Integrated online [**web reader**](./st-web.md) for reading absolutely
  anywhere on any device.

  ![v3 web reader showing highlight and underline style](/img/v3-web-reader.png)

- [macOS](./st-apps.md#macos), [watchOS](./st-apps.md#watchos), and
  [tvOS](./st-apps.md#tvos) are all new additions to the Storyteller family.

  ![v3 macOS library view](/img/v3-mac-library.png)

  ![v3 macOS reader showing image viewer in left drawer](/img/v3-mac-reader.png)

  |                v3 watch homepage                 |                        v3 watch select                        |                 v3 watch streaming                 |
  | :----------------------------------------------: | :-----------------------------------------------------------: | :------------------------------------------------: |
  | ![v3 Watch Homepage](/img/v3-watch-homepage.png) | ![v3 Watch select books *on watch*](/img/v3-watch-select.png) | ![v3 Watch audio player](/img/v3-watch-stream.png) |

- [**KOReader integration**](./koreader.md) via KOReader plug-ins to keep your
  KOReader and Storyteller progress perfectly synced.
- [**Send to Kindle**](./preferences.md#devices--tokens) via Kindle email
  address: you can send a book to anyone if you have their Kindle email address.
- Storyteller epubs also **[work with many apps](./playing.md#other-apps).**
  Storyteller wants to be everything you want in an e-reader, but if you have an
  app that supports EPUB 3 Media Overlays that you love, there is a decent
  chance it can play Storyteller-produced readalouds. You can download them from
  Storyteller and add them to your app, or if the app supports
  [**OPDS feeds**](./opds.md), the Storyteller library supports both OPDS 1.2
  and OPDS 2.0 feeds.

### Library management

- Organize and access all your ebooks (EPUBs) and audiobooks (most standard
  audio files) in one place or share management with other popular applications.
- Edit metadata and customize cover art. In addition to reading metadata right
  out of your files, Storyteller can get metadata and high resolution cover art
  from Hardcover, Audnexus, and iTunes.
- Easy book ingestion via manual addition or auto-import to library or
  collections.
- Create collections and shelves to further organize your books for community
  and personal use.
- Track your reading status, ratings and reviews right in Storyteller.

### Multiuser support

In addition to _send to Kindle_ and _OPDS feeds_, you can share your entire
library (or special collections) with friends and family as well. It is as easy
as sending them an email or messaging them a personalized link.

With this access, they can keep track of their statuses, reviews, and ratings
and make their own personal shelves of books.

### Individual control

Storyteller is _self-hosted_ software. This means that instead of running on
servers owned by a company or other organization, it runs on your servers. You
own your content and your data, and it will always be available to you!

---

## How do I use it?

- If you're looking to host your own Storyteller instance, step-by-step
  instructions start [here](./self-hosting.md).
- If someone you know has already created a Storyteller instance and invited you
  to it, and you'd just like to read the books they've shared with you,
  [these streamlined instructions](./tut-basic-user.md) will get you reading,
  listening, or read-listening in no time.

---

## Requirements

- Resource Requirements - Before going further, take a moment to read the
  documentation on [minimum necessary resources](./resources.md) and make sure
  that you have a machine that will be able to run Storyteller!
- [Docker](https://docs.docker.com) - you will need to run Docker. If you're new
  to it, these [easy instructions](./tut-docker.md) will get you going without
  too much work.
- [Storyteller Server](https://storyteller-platform.gitlab.io/storyteller/) -
  You will need to either run the Storyteller server
  [locally](./self-hosting.md) or on a
  [paid hosting service](./resources.md#other-hosting-options).
- [Storyteller Apps](./st-apps.md) - The Storyteller apps are by far the best
  way to enjoy your aligned books, but there are several
  [other options](./playing.md#other-apps) available as well.
- DRM-free ebooks and audiobooks
  - Storyteller can only process and play files that are free of digital rights
    management (DRM).
  - For audiobooks:
    - [Libro.fm](https://libro.fm/) is an online platform for audiobooks that
      sells only DRM-free audiobook files, _and they share revenue from your
      purchase with your local bookstore_. Without a monthly membership, their
      prices for some books can be very high, but they have a massive selection
      of books; I have yet to be unable to find what I'm looking for there.
    - [Downpour.com](https://www.downpour.com/) also sells DRM-free audiobooks
      that can be downloaded as .m4b or .mp3 files.
  - For ebooks (a little harder to find):
    - Some publishers, like Tor and Dragonsteel (Brandon Sanderson's publishing
      company), simply provide books DRM-free, though that doesn't mean that all
      online storefronts make it straightforward to actually access the book
      files directly.
    - [Rakuten Kobo](https://www.kobo.com/): it's easy to download book files
      from your purchased books, and books that are sold without DRM can be
      downloaded as EPUB files.
