---
title: Basic User Quick Reference
---

Congrats! Someone who loves you (or at least likes you a lot) has shared their
digital library with you! This page will get you reading and listening with a
minimum of technical know-how.

Storyteller lets you read an ebook, listen to its audiobook, or do both at once
with the text highlighted as it's read aloud. We call these books
**readalouds**. Your place is kept in sync between the audio and the text, and
across all your devices.

## How do I get started?

1. Open the invite link you were sent. It only works once.
2. Your email address is already filled in. Choose a **display name** (this is
   the name shown in the app; it does not need to be your full name), a
   **username** and a **password**.
3. Click **Create account**.

If the library owner lets you sign in with another account, like Google, you'll
also see a **Continue with** button for it.

:::note

Because Storyteller is self-hosted, you need to be able to reach the owner's
server. Depending on how they've set it up, that means one of three things: it
just works from anywhere, you need to be on their home network, or you need to
join their [Tailscale network](./cg-tailscale.md). If the link doesn't load, ask
the owner which one applies to you.

:::

## How can I read a book right away?

You can start reading right away in any web browser. Open a book and press
**Read**. See the [web reader](./st-web.md) page for all its settings.

## Are there apps?

The Storyteller app is the best way to read and listen to your books. Get it
from the
[iOS App Store](https://apps.apple.com/us/app/storyteller-reader/id6474467720)
or the
[Google Play Store](https://play.google.com/store/apps/details?id=dev.smoores.Storyteller).

To sign in, add a new Storyteller server in the app, enter your library's web
address (the start of your invite link, such as
`https://storyteller.example.com`), then your username and password. (QR code
sign-in is coming!)

See the [Storyteller apps](./st-apps.md) page for everything else the apps can
do. If you already use the app for another Storyteller library, you can add this
one too. The apps can connect to several libraries at once.

## What is a readaloud book?

A book with the readaloud badge has its text and audio aligned. When you
download it, the app picks the readaloud version automatically. Books without
the badge are a plain ebook or a plain audiobook.

:::tip

Readalouds include the whole audiobook, so they're big — sometimes hundreds of
MB. Download them over Wi-Fi, and check you have room on your device.

:::

## Does Storyteller keep my position across devices?

Your reading position syncs between all your devices whenever they can reach the
server. Start on your phone, pick up on your tablet, and you'll be right where
you left off.

## What else can I do with Storyteller?

You can organize your books and keep track of your reading:

- **Reading status** (To read, Reading, Read, and any others the owner has
  added)
- **Ratings and reviews**
- **[Shelves](./shelves.md)**: your own lists of books, including smart shelves
  that update themselves
- **Highlights and notes**: in the apps, these currently stay on the device.
  Syncing your notes and highlights is coming very soon.

:::info

Other users can't see any of this information, but be aware that the library
owner can technically see it, since it's stored in their database.

:::

## What if I can't find a book?

You only see the books in the collections you've been given access to. If a
friend mentions a book you can't find, ask the library owner. The owner is also
who to ask for new books, a new reading status option, or help signing in.

## What if I forgot my password?

Click **Forgot password?** on the login page, enter your username or email, and
follow the link in the email you get. Be aware that the link expires after one
hour. If you don't see **Forgot password?**, your library's admin(s) can reset
your password for you.

## Are there other ways to read?

- **[Send to Kindle](./preferences.md#devices--tokens)**: if the owner has set
  up email, you can send books straight to your Kindle.
- **[KOReader](./koreader.md)**: read and listen on e-ink readers like Kobo and
  PocketBook.
- **[Other apps](./playing.md#other-apps)**: many reading apps can play
  readalouds. If yours supports [OPDS](./opds.md), create an API token under
  **Preferences → Devices & Tokens** and use it instead of your password.
