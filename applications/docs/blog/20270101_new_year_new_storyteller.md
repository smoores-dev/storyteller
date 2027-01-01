---
title: "New year, new Storyteller: v3 Server released + brand new v3 beta apps!"
authors: ["smoores", "tefkah"]
date: 2027-01-01
pinned: true
---

After almost 12 months(!!) since we pushed the first commit, more than 150k
lines of code added to web app alone, and over 200 merge requests merged after
declaring it was
["90% done"](https://discord.com/channels/1300864558545764352/1362898529059602613/1587265733983862865),
it's finally here: Storyteller v3!!! Scroll to
[here](/blog/20270101_new_year_new_storyteller#web-v3) if you don't want me
(Thomas) to wax sentimentally a bit and want to go straight to what's new!

<!-- truncate -->

## My journey with Storyteller

I started using Storyteller in ~mid 2025 shortly after the
[v2 launch](https://smoores.dev/post/announcing_storyteller_v2/) in which Shane
took Storyteller from a nice alignment tool to a proper library management
platform. As someone with ADHD I had recently got back into reading using this
one weird hack doctors don't want you to know about: I bought both the physical
book and the audiobook, then just listened to the audiobook while reading said
book until I got locked in and found the audiobook narrator going too slow and
ditching them for my not as nice sounding but faster internal voice.

I was very pleased with this discovery, although anyone who I tried to persuade
of this method, while glad for me, seemed think I was trying to overengineer the
ostensibly quite simple task of "reading". But clearly my setup was
*under*engineered if anything, because it had one fatal flaw: it was so annoying
to have to find my way back in the audiobook after reading my dumb physical
book! Surely some genius must have already figured this out: I knew that Amazon
did something like this but you needed to then rebuy your books on Kindle, which
I definitely wasn't keen on. Ofc such a genius by the name of Shane Friedman had
already made this very thing, Storyteller!! Even better, Storyteller was written
in a familiar Typescript/Next/Tailwind stack, so I could help contribute with
maybe a fewwww things that bothered me and oh shit I've spent an entire year
making the book reading app instead of reading books. Oh well!

### Storyteller's goals

This last year especially has seen a huge increase in the number, but especially
(expected) feature sets of book management platforms (including our own!). We
think this is great! The more people getting (further) into reading and out of
monopolists like Amazon's hands the merrier. With this proliferation of high
quality library management platforms and reading apps however, often comes the
expectation or desire (sometimes from the community, but most often just from us
feeling FOMO!) to match certain features other apps have. That's great, and
please don't hesitate to post your suggestions in our
[Feedback channel](https://discord.com/channels/1300864558545764352/1455253758417305641)!

Mostly as a sort of "north star" for the new year I would like to sort of set
out what _for me_ (Thomas) the direction I want to sail with Storyteller to.
During many conversations with Jess, our awesome product manager, and Shane, I
keep coming to two sort of core "feelings" surrounding Storyteller which I will
take with me to the new year.

#### Storyteller is a _nice_ place for your books, and for you!

Storyteller may not be the best performance wise, or the most featureful, but we
spend a LOT of time thinking about almost all aspects of how Storyteller works
(especially Jess!), and try to put fun little things in the UI when we can.
Simultaneously, we try to (and I think succeed in!) creating a community that's
very welcoming and engaged.

In Dutch we have a great word for this: _gezellig_. Sort of a blend of pleasant,
cosy and inviting. That's how I think of Storyteller, and what I would like our
apps and community to be!

Now, being a nice place for your books _does_ mean that certain things should be
possible in there, like oh idk actually keeping your notes and highlights
synced? Searching through all your books? Having an option for Storyteller not
to overwrite your books metadata? So, in the new year I want to focus on making
sure we have at least enough features that people (like us!) will not feel like
they need to sacrifice anything to use Storyteller, make Storyteller interop
with other systems better, and continue to try and make Storyteller more cozy :)

#### All ways of reading are valid, and we want to support as many of them as we can!

I always find it funny that Shane's main goal (and use) of Storyteller was to
just keep his place between reading in bed and listening on his runs, and as a
sidenote creating the ideal neurodivergent reading app (to me, at least!).
Immersive reading/readaloud mode/reading along is so nice to me, and, as many
folks have expressed, has gotten so many people back into reading that otherwise
struggled with it.

Storyteller at its core still differentiates itself with our focus on
synchronizing audio and text: it's like our whole thing, that's likely why
you're here! But in the new year I would like us to use all the hard work Shane
has put into evolving our alignment strategy to push Storyteller to allow for
even more ways to read things. We are very close to being able to do much more
finegrained alignment at the word level, which will allow for many many more
ways of reading immersively. We can't wait to show you!

Anyway, ramble over, here's what's new!!

## Web v3

The web app has been _completely_ overhauled. You probably won't even recognize
it!

![](./images/v3-web-dash.png)

This is not the right place to cover every new feature or change, but you can
get way in the weeds on the new documentation site:
[storyteller.sh](https://storyteller.sh/docs/welcome)! To try it out, make sure
that you are using the image tag `:web-v3` or `:latest`, with the optional
`-cuda-12`, `-cuda-13`, or `-vulkan` suffix, depending on your hardware. More on
hardware acceleration below!

We will cover some of the biggest changes though:

### New release schedule

Storyteller will now have two release channels: nightly and stable. You can use
the `:nightly[-(cuda-12|cuda-13|vulkan)]` tags to get updates from our nightly
scheduled release, and `:latest[-(cuda-12|cuda-13|vulkan)]` to get stable
updates from our twice-monthly scheduled release (1st and 15th of every month).
Urgent security patches will go out to both tags immediately.

Most folks will probably want to use the `:latest` tags, but if you really want
to make sure you get every change as soon as it's in, and you're okay with the
occasional regression, try out `:nightly`!

### A new alignment algorithm

![A blue-green crystal](./images/quartz-8646b5d8471fb53636a5d8251757cec4ebc1618fba2e5834a1a04607f1290980.png)

Some of you may have read about the new aligner when
[Shane, the lead maintainer, wrote about it a few months ago](https://smoores.dev/post/automating_immersive_reading/).
It's now the only alignment algorithm Storyteller supports, and it's a huge
improvement over the previous whisper-based aligner! It's
[much faster](/blog/20260920_quartznet) _and_ much more accurate. It also has
much better timing, so your highlights will move at _just_ the right moment
between words.

The new aligner is based on ONNX runtime, and we have pared back our
acceleration frameworks to CPU (`:latest`), CUDA (`:latest-cuda-12`,
`:latest-cuda-13`), and Vulkan (`:latest-vulkan`). If you have a non-NVIDIA GPU
(including both discrete and integrated AMD and Intel GPUs), try out the Vulkan
image! For reference, a full novel usually takes ten minutes or less to align on
my AMD Radeon RX6700XT.

If you relied on `ghost-story` for remote transcoding with whisper, we now have
[estie](https://storyteller.sh/libraries/estie) which serves the same purpose!
Spin up an estie server on your Mac desktop or your gaming PC and point your
Storyteller server at it to offload transcription.

And finally, if you relied on paid, hosted options for transcoding with the old
aligner, our friends at ElfHosted have spun up
[elfhosted.ai/storyteller](https://elfhosted.ai/storyteller), a hosted estie
server for offloading transcription!

### A stable web reader

Some of you may say "huh, hasn't the web reader been available since last
year??" and yes you would be very correct. However, we had kept it behind an
`ENABLE_WEB_READER` flag because we (Thomas) were cowards and because there were
still too many small issues with it.

We've revamped it a bit, squashed a lot of the bugs, and
[feel comfortable having you use it!](https://storyteller.sh/docs/st-web)

### Transcode-on-import

The new aligner no longer needs to split audio into smaller tracks before
transcribing, so we dropped the split-and-transcode step from the alignment
pipeline. If you still want to transcode your audio files, you can now configure
Storyteller to automatically transcode your audio files when it imports them
into your library!

![](./images/v3-transcode-settings.png)

### Book reports

After you've aligned a book, Storyteller now shows a grade that represents how
well the resulting readaloud is aligned. You can review the details of the
alignment, including seeing exactly which sentences and audio clips did and
didn't get aligned, and even tell Storyteller to realign while skipping certain
chapters or chunks of audio.

![](./images/v3-book-report.png)

### Shelves

We now have shelves! Shelves are personal lists that every user has the ability
to create. Shelves can be either static or "smart". A static shelf is just a
hand-curated list of books (e.g. "Books to read in 2027"). A smart shelf is
populated dynamically by your library's metadata:

![](./images/v3-shelves.png)

### Metadata

You can now import metadata from Audnexus or Hardcover into your library! When
looking at a single book's detail page or panel, you can choose to import
metadata. Choose your provider and pick the fields that you want to import:

![](./images/v3-metadata-import.png)

You can import cover images, too!

![](./images/v3-cover-import.png)

### And more!

There really is a lot more in the v3 web app, and we still have more planned!
Head over to the [documentation site](https://storyteller.sh) to learn more
about what you can do in v3!

## Mobile v3 beta

We're also releasing the v3 mobile apps as a public beta! The v3 mobile apps
**require** the v3 web app, so update your web app _first_, before trying out
the beta apps.

:::warning[Already have the Storyteller app?]

If you install the beta now, **it will erase your existing notes and
highlights**. We'll have a migration path later, but that won't work if you've
already installed the beta. So if you want to keep them, stay on the current app
until then!

:::

The mobile apps were previously written with React Native, with native modules
for the actual reader and audio player. The new mobile apps are built on
[Silveran's](https://github.com/kyonifer/silveran-reader/) native Swift core,
with native SwiftUI and Jetpack Compose interfaces for iOS and Android
respectively. Silveran was a third-party reader app for Storyteller — now Kyle
has joined the core maintainers' team and is leading the v3 mobile apps!

Because the apps have been completely rebuilt from the ground up, they're going
to take some more time to be fully baked. To start, we're going to release a
public beta, which anyone can join!

- **iPhone, iPad, Mac and Apple TV**: join the beta on
  [TestFlight](https://testflight.apple.com/join/8AVqCNrJ).
- **Android**: join the beta on
  [Google Play](https://play.google.com/apps/testing/dev.smoores.Storyteller),
  or get the APK from our
  [GitLab releases](https://gitlab.com/storyteller-platform/storyteller/-/releases).
  You can install the APK yourself or use
  [Obtainium](<https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/%7B%22id%22%3A%20%22dev.smoores.Storyteller%22%2C%20%22url%22%3A%20%22https%3A%2F%2Fgitlab.com%2Fstoryteller-platform%2Fstoryteller%22%2C%20%22author%22%3A%20%22Storyteller%20Team%22%2C%20%22name%22%3A%20%22Storyteller%22%2C%20%22preferredApkIndex%22%3A%200%2C%20%22additionalSettings%22%3A%20%22%7B%5C%22fallbackToOlderReleases%5C%22%3Atrue%2C%5C%22versionExtractionRegEx%5C%22%3A%5C%22clients-v(.*)%5C%22%2C%5C%22matchGroupToUse%5C%22%3A%5C%22%241%5C%22%2C%5C%22versionDetection%5C%22%3Afalse%2C%5C%22releaseDateAsVersion%5C%22%3Afalse%2C%5C%22useVersionCodeAsOSVersion%5C%22%3Afalse%2C%5C%22apkFilterRegEx%5C%22%3A%5C%22Android%20%5C%5C%5C%5C(APK%5C%5C%5C%5C)%5C%22%2C%5C%22invertAPKFilter%5C%22%3Afalse%2C%5C%22autoApkFilterByArch%5C%22%3Afalse%2C%5C%22minimumUpdateAgeDays%5C%22%3A%5C%22%5C%22%2C%5C%22exemptFromBackgroundUpdates%5C%22%3Afalse%2C%5C%22skipUpdateNotifications%5C%22%3Afalse%2C%5C%22refreshBeforeDownload%5C%22%3Afalse%2C%5C%22detectionDateAsReleaseDate%5C%22%3Afalse%2C%5C%22trackOnly%5C%22%3Afalse%2C%5C%22appName%5C%22%3A%5C%22%5C%22%2C%5C%22appAuthor%5C%22%3A%5C%22Storyteller%20Team%5C%22%2C%5C%22installerMode%5C%22%3A%5C%22%5C%22%2C%5C%22shizukuPretendToBeGooglePlay%5C%22%3Afalse%2C%5C%22allowInsecure%5C%22%3Afalse%2C%5C%22allowedSigningCertHashes%5C%22%3A%5C%22%5C%22%2C%5C%22about%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthStaleRelease%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthStaleVersion%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthFailedChecks%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthArchived%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthFilteredReleases%5C%22%3A%5C%22%5C%22%7D%22%7D>).

The new apps support many of the new web v3 features, including shelves,
ratings, reviews, cover-derived colors, and more. They also have considerably
improved reading interfaces!

In the v3 mobile apps, you can fully customize the menubar, miniplayer, and
"dock" with our new
[complication system](https://storyteller.sh/docs/st-apps#complications). You
can also customize readaloud decoration — you can highlight the current sentence
with a background color, an underline, or text color. The defaults are great,
and there's a ton more to tweak if you find you want to!

## On the horizon

In the
[v2 announcement post](https://smoores.dev/post/announcing_storyteller_v2#on-the-horizon),
Shane mentioned what features would follow after the v2 launch. I think now's a
nice time to reflect whether we made those goals!

- [x] **New v2 mobile apps**: Definitely done, we even have v3 apps coming.
- [x] **A web reader**. Check!
- [x] **Even more library management features**. Oh yeah.
- [ ] **AI generated audio.** Not yet, but...

I'd also like to take a moment to tease the upcoming features! There's soooo
much more coming, but my lawyer said I'm not allowed to promise things until
they're at least 8*6*% done, so here are the ones we can definitely say are
coming 🔜

- [Text-to-speech, very very soon](https://gitlab.com/storyteller-platform/storyteller/-/merge_requests/739).
  Finally! Huge thanks to Justus for pushing for this so much.
- [Synced highlights and notes](https://gitlab.com/storyteller-platform/storyteller/-/merge_requests/640)
  (finally!)

and, the biggest one...

- A desktop app for the server for Windows, Linux and macOS! No messing around
  with Docker anymore, just install Storyteller like any other normal program.
  This is mostly done, but there's a few kinks we need to work out to get it
  right, so no promises on a date yet, but... soon!

## Thank yous

These releases were _massive_ undertakings, and they could not have happened (or
even gotten close!) without the hard work of all of the core maintainers,
contributors, and the active members on the
[Storyteller Discord server](https://discord.gg/KhSvFqcrza), who gave us
feedback, kept our spirits up, and had _tremendous_ patience with us while we
took our time to make this thing.

### Core maintainers

- Jess Runnels (`@jess`)
- Kyle Kauffman (`@kyonifer`)
- Tyler Coffman (`@t-real`)
- William Goldberg (`@Crabboss`)

### Contributors

- Just2it
- kbuffington
- Hayk Sahakyan
- Arthur TROUILLET
- Benjamin Issa
- Branden Siegle
- Jordan Hicks
- Ken Jorissen
- koto
- Martin Williams
- Pete Kemp
- Rafael Contreras
- Robert Wallis
- Sergey Chernyaev
- Sylvain Jallard
- tataxfn
- tecosaur
- Zach Yale

### Contributors to v2 this year

- Arishaig
- Bart Louwers
- Cal Hinshaw
- Cassie
- Dane Lipscombe
- Gabriel Gagnon
- Kevin Patel
- Moritz Ketzer
- Noah Bare
- ObscureBrandon
- Rachel S
- Wintermute

---

We hope you love it!

Yours truly,

Shane Friedman, Lead Maintainer

Thomas F. K. Jorna, web guy
