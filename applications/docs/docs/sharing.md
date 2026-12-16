---
title: Sharing your library
---

## Inviting friends and family

After you have done all the hard work to set up your amazing library, you may
wish to invite friends and family to your Storyteller server.

Rather than sharing a username and password, you should set up separate accounts
for each user. Setting up separate accounts will allow you to grant specific
permissions to each user, and it means everyone gets their own
[reading position, statuses, ratings and shelves](./personal.md).

In most cases, you'll want your users to have the **Basic** capabilities, which
allow them to see the list of books on the server and download and play
individual books.

![Image of invite dialog box](/img/v3-invite.png)

### Sharing invite links via email

If you have set up Storyteller's [email settings](settings.md#email), you can
use them to send the invite directly from Storyteller. Go to **Settings → Users
→ Invites** and choose **Invite user**.

```
Hello!

You've been invited to the "Friedmans" Storyteller library.

You can accept your invite by following this link:

https://storyteller.example.com/invites/a3b1138a68b3
```

Inviting users by email requires password login to be turned on. If you have
turned it off so that everyone signs in with [single sign-on](./tut-oauth.md),
Storyteller will ask you to enable password login before you can invite users by
email.

### Manually sharing invite links

If you haven't set up email in Storyteller, you can also simply copy the invite
link that Storyteller provides for you and share it with your intended users.

Make sure to have your web URL properly set up under
[Settings → Server → Identity](settings.md#identity) before you share any
invites as the web URL is part of the invite code that is generated.

You may also want to send them a link to [this page](./tut-basic-user.md) in the
documentation to help them get up and reading as quickly as possible.

### Accepting an invite

When your users follow the invite link, they set up their account with their
email, name, username and password. If you have set up
[single sign-on](./tut-oauth.md), they can choose to continue with one of those
providers instead.

---

## User permissions

You can also invite additional _administrators_, or give users fine-grained
permissions (for example, you may choose to give a user the capability to add
and align new books, but not to invite new users or view other users'
information).

### Basic permissions

For users to be able to easily navigate and play books, these basic permissions
are required. These are the permissions that are turned on when you choose
**Basic**.

- **See book info** - allows the user to see the details of a book.
- **Download synced books** - allows downloading of books to a device and
  playing/reading/listening to books in the app.
- **List all books** - allows the user to view all books _for which they have
  been given permission_. If they are only invited to a particular
  [collection](./collections.md), they will only see the books in that
  collection.

If you want to share only some of your books with a user, put those books in a
private collection and add the user under **Invite users** for that collection.
See [Collections](./collections.md) for more about how collections control what
each user can see.

### Advanced permissions

These advanced functions should probably be reserved for other administrators of
your instance.

- **Books** - Upload new books, Manage book syncing, Change book info, Delete
  books
- **Collections** - Create collections
- **Invitations** - See user invites, Invite new users, Delete user invites
- **Users** - List all users, See other users' info, Delete users, Update other
  users' permissions, Reset user passwords
- **Server** - Change server settings

## Reading on other devices and apps

Once your users have accounts, there are several ways for them to read and
listen beyond the web:

- **[The Storyteller apps](./st-apps.md)** for iOS and Android. Users can sign
  in quickly by pairing with a QR code from
  [Preferences → Devices & tokens](./preferences.md#devices--tokens).
- **[Send to Kindle](./preferences.md#devices--tokens)** emails ebooks straight
  to a Kindle. This only works if you have set up [email](./settings.md#email)
  on the server.
- **[OPDS](./opds.md)** lets users browse and download your library in other
  reading apps. You need to turn on [OPDS](./settings.md#opds) first, and each
  user signs in with an API token from their Preferences.
- **[KOReader](./koreader.md)** for e-ink readers and other devices that run it.
