---
title: Library Settings
---

Storyteller v3 has many more library-wide settings than v2. From file management
to accessing logs and back-ups, controlling your library is mostly accomplished
from the Settings page which can be reached by clicking the small gear at the
bottom of the primary left sidebar.

## Configuration

Setting the default configuration for your library ensures that your media files
are handled and processed according to your desires.

### Files

#### Import rules

Storyteller can automatically import books placed in certain folders. You can
configure that behavior here.

![Image of import rules settings](/img/v3-settings-import-rules.png)

:::warning

Big changes are coming to our file management system soon.

:::

You can upload books one at a time through the web client, import them from
another server or set up automatic imports. Automatic imports can be uncollected
or based on particular collections. For uncollected books, the watch folder is
defined here.

**_Be aware that uncollected books are visible to all users._** Any books you do
not want shared with all users should be imported or added directly into a
collection.

A full discussion and instructions on
[how to add books to Storyteller](adding.md) as well as set up automatic imports
into specific collections is found elsewhere in this documentation, but this
setting is where you designate the watch folder for _uncollected_ books.

##### Default import mode

Currently, the options are:

- **Reference in place**: files stay where they are
- **Copy to library**: a copy goes into the library
- **Move to library**: files move into the library
- **Hard link**: a hard link is created in the library

##### EPUB 2 conversion

Storyteller can only write to EPUB 3 files, so EPUB 2 files are converted on
import. Additionally, readalouds require the EPUB 3 architecture to function.
When an EPUB 2 is detected on import, the options for conversion are:

- **Backup & rename**: the original EPUB is backed up and renamed with the
  extension \_epub2, a new EPUB 3 is created with the original name
- **Convert & rename**: the original file is left untouched, a new EPUB 3 is
  created with the extension \_epub3
- **Replace in place**: the book is upgraded in place, no backup is created
- **Skip**: the book is skipped and therefore not available for making
  readalouds

##### Folder and book rules

In this section, you can set up watch folders for Storyteller to auto-import
your media. Additionally, you can specify particular paths, sub-paths and even
specific books to ignore. If you have previously selected a book or folder to be
ignored and want to reverse that, this is where you will find all previously
excluded books and folders.

#### Scanning

Whole library scanning looks for new, changed, moved and missing files. Here is
where you can set up scheduled scanning. You can set up the scan interval with a
simple interval or with a [cron expression](https://crontab.cronhub.io).

![Image of scheduled scanning settings](/img/v3-settings-scanning.png)

Manual whole library scanning can be done from the
[maintenance page](#library-scan). Scanning individual book folders can be done
from the detail drawer and scanning a group of books can be done as a bulk
action.

### Metadata

Storyteller v3 is excited to have significantly improved metadata handling and
importing.

#### Metadata from files

This section determines how scans apply metadata read from book files. For EPUBs
that primarily means information found in the .opf. For audiobooks, it means the
metadata that is embedded in the file.

![Image of metadata from files handling](/img/v3-settings-metadata-files.png)

The three options are: Skip, Merge, Always override.

If you do not want your Storyteller metadata to be overwritten by metadata in
the incoming file, choose **skip** and Storyteller will not read the data from
the file. If you want Storyteller to always defer to the information in the
file, choose **always override**. Generally though, the best option is
**merge**. With merge, Storyteller extracts metadata from all files and combines
them where it can.

If an EPUB and audiobook are imported at the same time, preference is given to
the information in the EPUB. So for instance, the author and publication date
would come from the EPUB, but the narrator would come from the audiobook.

Additionally, you can customize different behaviors for different fields if you
need better control.

#### Metadata providers

Storyteller v3 now has basic metadata reconciliation using
[Audnexus](https://audnex.us) and [Hardcover](https://hardcover.app).

![Image of metadata provider settings](/img/v3-settings-metadata-providers.png)

If you would like metadata from these sources to be applied automatically, you
can set your match tolerances here.

For Hardcover to work, you must have a Hardcover account and
[generate a personal token](https://docs.hardcover.app/api/getting-started/#getting-an-api-key).
Find your token on hardcover.app under Settings, then API access. Storyteller
checks it with Hardcover before saving it.

#### Default status

Every user is able to select their own default status for new books, but here is
where you set the default status for new users.

![Image of default library status setting](/img/v3-settings-status.png)

For a library with several family members with diverse tastes, we recommend you
set the default status to _none_. This makes the experience most like a real
library where your users can browse the entire library (or whichever collections
they have access to) and select which books they want to add to their _to read_
status.

### Processing

The beating heart of Storyteller is the creation of readaloud books from EPUBs
and audiobooks. How Storyteller processes those books is handled on this page.

#### Alignment

Settings for selecting which aligner to use, on which device alignment should be
done, and whether GPU acceleration can be used.

![image of alignment settings](/img/v3-settings-alignment.png)

In v2, Storyteller transcribes the audio directly to text, then matches that
transcript to the book text using Error Align. This is very well tested, and has
many options for offloading transcription to another device or even to many
third-party services.

Storyteller v3 introduces transcription via a Connectionist Temporal
Classification (CTC) algorithm. It is more accurate, _much_ faster, gives better
word timings, and works well across languages. CTC emission generation can be
done on the machine hosting Storyteller or offloaded to another server.

There are several advanced settings, but for most users, the default settings
are best.

##### Limiting resources

Please note that the transcription task will, by default, use as many CPU cores
and as much RAM as is available, and Docker, by default, will give it access to
all of the resources on your system. Given how long the transcription task can
take, this is likely not what you want, especially if you are running other
services on your system.

It's recommended that you use the `--memory` and `--cpus` flags on your
`docker run` command to limit the resources available to the API service
container. For example, the following will run the container with access to 24GB
of memory and 8 CPU cores:

```shell
docker run -v ~/Documents/Storyteller:/data -p 8001:8001 --memory=24g --cpus=8 registry.gitlab.com/storyteller-platform/storyteller:latest
```

#### Audio

In this section, you may select the preferred codec used for the audio in your
readaloud files. Default leaves the files untouched. If you pre-process your
files or do not want them modified for the readaloud, this is the correct
option.

![Image of the audio section of settings](/img/v3-settings-audio.png)

However, audiobooks can be quite large and Storyteller makes a copy in the cache
and embeds a copy (in pieces) into the newly created readaloud. This can begin
to eat up your storage space pretty quickly. With the exception of graphic
audiobooks, most audiobooks are not actually recorded in stereo (it is one
speaking voice coming right at you) and can be safely re-encoded to a lower
fidelity with almost imperceptible loss in quality.

In fact, the
[Opus codec](https://tonalux.org/blog/opus-codec-celt-silk-architecture-explained)
was developed with the express purpose of creating very small files for
streaming on the internet. Using Opus makes your Readalouds smaller which saves
space and provides for faster downloads, all while sacrificing very little in
terms of audible quality.

For these reasons, Storyteller recommends re-encoding most audiobooks with Opus
at a bitrate of 32 kb/s. The exception here would be graphic audiobooks or Dolby
audiobooks which also include a lot of additional sound engineering.

#### Readaloud

Last in this section is to select where new readaloud files are saved for books
that were not uploaded through the web client and whether or not to
automatically clean up the cache after an alignment is completed.

![Image of the readaloud settings](/img/v3-settings-readaloud.png)

When Storyteller generates a readaloud, the new file can be placed in one of
four locations:

- alongside the input EPUB with a suffix
- alongside the input EPUB in a folder
- in a custom folder
- in the Storyteller internal folder

If you choose a suffix, the default is _(readaloud)_, but this can be changed to
whatever you want. When you download a readaloud to your computer, the suffix is
not included.

### Server

#### Identity

Set up your library name, the web URL and even pick a custom icon.

![Image of server identity settings](/img/v3-settings-identity.png)

You do not need to add information here unless you are planning to share your
library with friends and family, but it is still important to understand where
to reach your server. Putting the correct web URL here will mean you always have
a place to go and quickly grab it.

As a default, your Storyteller library will be available to you

- on the server itself, in any web browser, at http://localhost:8001
- on your local area network - at the local IP address for the server such as
  http://192.168.1.xxx:8001

If you want to access your server remotely, you must either

- open port 8001 on your network (not recommended)
- use a reverse-proxy (if you do not want to expose a port on the open internet)
- follow the [Tailscale community guide](./cg-tailscale.md) to use your
  Tailscale URL, which will be something like
  https://storyteller.tail-scale.ts.net/

Putting the full URL — including the proper URL scheme (http:// or https://) —
is best practice and may save you some confusion down the road.

Users do have the ability to be connected to multiple Storyteller libraries at
the same time (à la Plex), so give your library a distinctive name.

#### Authentication

You can use multiple custom authentication providers with Storyteller if you
choose. For detailed instructions, see our [OAuth tutorial](./tut-oauth.md).

![Image of authentication settings](/img/v3-settings-authentication.png)

#### Upload

You can enable maximum chunk size if you're running into maximum request size
issues with your reverse proxy or hosting provider.

![Image of upload settings](/img/v3-settings-upload.png)

#### Email

You can set up outgoing SMTP email to use for invitations, password resets, and
send to Kindle functionality.

![Image of email settings](/img/v3-settings-email.png)

If your email provider supports SMTP, you can simply follow their instructions
for configuring email in Storyteller. Otherwise, you can use a free SMTP relay
service, such as [SendGrid](https://sendgrid.com).

##### Setting up Gmail

You can configure Storyteller to send email through your Gmail account, via the
Gmail SMTP server.

1. Set the SMTP host to `smtp.gmail.com`
2. Set the SMTP port to `587`
3. Set the SMTP from to your full email address
4. Set the SMTP username to your full email address
5. Set the SMTP password to an
   [app password](https://support.google.com/mail/answer/185833)
6. Do _not_ check SMTP - Force TLS — port 587 on Google's SMTP server supports
   STARTTLS
7. Do _not_ check SMTP - Reject self-signed TLS certs

##### Setting up Proton Mail

You can configure Storyteller to send email through your Proton Mail account,
via the Proton SMTP server.

Follow the instructions [here](https://proton.me/support/smtp-submission) to
generate an SMTP authentication token.

1. Set the SMTP host to `smtp.protonmail.ch`
2. Set the SMTP port to `587`
3. Set the SMTP from to your full email address
4. Set the SMTP username to your full email address
5. Set the SMTP password to your SMTP token, from the Proton docs page linked
   above.
6. Do _not_ check SMTP - Force TLS — port 587 on Proton's SMTP server supports
   STARTTLS
7. Do _not_ check SMTP - Reject self-signed TLS certs

#### OPDS

Enabling OPDS lets compatible readers browse and download your library. For
detailed instructions, see our [OPDS Feed](./opds.md) page.

![Image of OPDS settings](/img/v3-settings-opds.png)

## Administration

### Users

Manage your users and their permissions in this section.

#### Invites

Invite new users to your server and manage pending invitations to your server.

![Image of invite settings](/img/v3-settings-invite.png)

#### Users

Manage your users. You can change their permissions, send a password reset or
remove them from your server.

Please note that when you remove a user from the server, all their data remains
in the database.

![Image of users settings](/img/v3-settings-users-redacted.png)

#### Resetting a password

There are three ways to reset a password.

**Forgot password (self-service).** Once [email is set up](#email), anyone with
an email address on their account can reset their own password:

1. On the login page, click **Forgot password?**
2. Enter your username or email address and click **Send reset link**.
3. Open the email from your Storyteller library and follow the link.
4. Choose a new password and click **Set new password**, then log in with it.

The link works once and expires after 60 minutes. If it has expired, just
request a new one. Server admins can change how long reset links last with the
`STORYTELLER_PASSWORD_RESET_EXPIRATION_MINUTES` environment variable. See
[additional environment variables](self-hosting.md#additional-env-variables-for-configuration).

:::note

The **Forgot password?** link only appears on the login page when email is set
up and password login is turned on. If you've
[turned off password login](tut-oauth.md#disabling-password-login), people sign
in through your OAuth provider instead.

:::

**From Settings.** Admins can send a reset link to any user from the Users list
above. This also needs email to be set up.

**From the command line.** If email isn't set up, or you're locked out of your
own admin account, you can reset any user's password (including admins) by
running a script in the Storyteller container with either their username or
their email address.

To reset a password by username, run:

```sh
docker exec -it <container-name-or-id> scripts/reset-password.sh --username <username>
```

To reset it by email, run:

```sh
docker exec -it <container-name-or-id> scripts/reset-password.sh --email <email>
```

### Maintenance

#### Library scan

Will re-read every import path and all book metadata, even for unchanged files.

![Image of full library scan setting](/img/v3-settings-scan.png)

#### Caches

Cached files can be removed without losing data to save space, but may make some
operations take longer.

![Image of caches settings](/img/v3-settings-caches.png)

#### Leftover files

Files that are in Storyteller's assets directory, but aren't referenced by any
book.

![Image of leftover files settings](/img/v3-settings-leftovers.png)

#### Server logs

Log files are deleted automatically after the retention period set on the logs
page, but can be manually purged here.

![Image of server log cache cleanup](/img/v3-settings-log-cache.png)

#### Rewrite file paths

Update stored absolute file paths after moving your library or importing a
database from another machine. Paths starting with the old prefix are rewritten
to the new one.

![Image of file path update setting](/img/v3-settings-paths.png)

### Changelog

![Image of change log settings page](/img/v3-settings-admin-3-changelog.png)

### Logs

![Image of logs setting page](/img/v3-settings-admin-4-logs.png)

From this page, you can see the logs for the Storyteller server. You can also
toggle debug mode and download a copy of the logs.

### Processing queue

![Image of the processing queue settings page](/img/v3-settings-admin-5-queue.png)

### Data & backups

![Image of data and backups setting page](/img/v3-settings-admin-6-data.png)

#### Database

You can download a snapshot of the live database or store a backup on the
server.

#### Scheduled backups

You can automatically back up the database on a schedule. Old scheduled backups
are pruned; manual backups are never touched.
