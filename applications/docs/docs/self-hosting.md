---
title: Self-hosting
---

# Self-hosting

Storyteller is a _platform_ for readaloud books. We provide tools for creating,
managing, and reading/listening to them. Because we rely on open specifications,
such as the EPUB 3 Media Overlay spec, you can use each part of the Storyteller
platform alongside other software as well! You're not locked in.

**The server** serves a REST API that powers the mobile apps, as well as a web
interface for managing your Storyteller instance and library of ebooks,
audiobooks, and readaloud books. The server is responsible for actually aligning
audiobooks and ebooks.

**The mobile apps** provide a reading and listening experience for ebooks,
audiobooks, and the readaloud books.

As an instance administrator, you'll need to run the Storyteller server. You and
your users can connect to your instance from the mobile apps, or download the
aligned books from the web interface.

:::info{title="Minimum resources"}

Before going further, take a moment to read the documentation on
[minimum necessary resources](./resources.md) and make sure that you have a
machine that will be able to run Storyteller!

If you don't, or you'd rather not have to go through the hassle of managing your
own server (it can be fun, really!), you can also create a Storyteller instance
on [PikaPods](https://www.pikapods.com/pods?run=storyteller) or
[ElfHosted](https://store.elfhosted.com/product/storyteller/). PikaPods and
ElfHosted are services for running open source apps like Storyteller. They're
paid services, and they share profits with open source maintainers, so every
PikaPods/ElfHosted instance helps support future Storyteller development.

But if you think you would be interested in self-hosting, and you're just not
sure how to get started, don't hesitate to reach out for help!
[We've got a great community](./say-hi.md), and we'd be happy to help you get
started.

:::

---

## How to run the Storyteller server

The Storyteller server (also referred to as the “backend server” or the “web
server”) is published as a Docker image on the GitLab Container Registry. We
recommend using [Docker Compose](https://docs.docker.com/compose/) to configure
your server.

<details>
    <summary>What’s a Docker image?</summary>

    A Docker image describes an isolated environment to run a software program
    in. The resulting environment is called a Docker “container.” If you’re
    familiar with software development, there are [introductory videos and docs
    on the Docker documentation site](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/).

    If that’s a bunch of gibberish to you, no worries! You can read through our
    [introduction to Docker for self-hosters](./tut-docker.md), ask
    questions in our [Discord server](https://discord.gg/KhSvFqcrza), or, as
    a last resort, [run Storyteller on PikaPods](https://www.pikapods.com/pods?run=storyteller)
    or [ElfHosted](https://store.elfhosted.com/product/storyteller/),
    where they will do all of the hard work for you!

</details>

Create a folder called “Storyteller” somewhere in your home/user directory
(`/home/<username>` on Linux, `/Users/<username>` on macOS, `C:` on Windows). In
that folder, make a file called `compose.yaml`. Put the following in that file
and save it:

```yaml
services:
  web:
    image: registry.gitlab.com/storyteller-platform/storyteller:latest
    volumes:
      - ~/Storyteller:/data:rw
    ports:
      - "8001:8001"
```

To run the container with Docker Compose, we use the `compose` subcommand for
Docker. Here is a quick summary of some useful commands:

- The command `docker compose up` will create and start all containers in the
  `compose.yaml` file (ours only has one, `web`). You can add the `-d` flag (“d”
  for “daemon”) to run the containers in the background.
- `docker compose down` will stop _and delete_ all containers.
- `docker compose start` and `docker compose stop` can be used to start and stop
  the container, without deleting and recreating it.
- `docker compose pull` will pull the latest images for all containers in the
  `compose.yaml`.
- `docker compose logs` will display the logs for the containers. You can add
  the `-f` flag to "follow" the logs — they will stream live from the container
  until you press `Ctrl+C` to stop them.

Usually you'll use `docker compose up -d` to start your containers in the
background. Then, as needed, you can use `docker compose logs -f` to see your
logs (you can also see your logs directly in your Storyteller web app, in the
Settings page).

To update your server, run `docker compose pull`, and then
`docker compose up -d` again to recreate the container with the new image.

---

## Secrets

Storyteller requires exactly one “secret.” A secret, in software development,
refers to any piece of information that your users are absolutely not allowed to
see. The `STORYTELLER_SECRET_KEY` is used as part of the flow for generating
authentication tokens for users. **If someone else knew this secret, they could
forge authentication tokens for your Storyteller instance.** So it’s important
that it’s generated securely and kept safe!

If you don't specify a secret, Storyteller will create one for you and put it in
your data directory. This is a perfectly acceptable setup, and you don't need to
change it if you don't want to.

You can also provide Storyteller with a secret key via the environment variable
`STORYTELLER_SECRET_KEY`. You can _also_ provide it as a mounted file, and tell
Storyteller where to find the mounted file with the environment variable
`STORYTELLER_SECRET_KEY_FILE`. Here’s how to do that:

1. First, generate a secure key with your password manager, the `openssl` CLI
   (`openssl rand -base64 32`), or use
   [1Password's online random password generator](https://1password.com/password-generator/).
2. Then place that key (it should be a random-looking string of numbers,
   letters, and symbols, like `q9XevwlhBJwP7XuZ71Q11JZ36s5IVAbrcndIlMf/EHo=`) in
   a text file in the same directory as your `compose.yaml` file. Name the file
   `STORYTELLER_SECRET_KEY.txt`
3. Update the `compose.yaml` file to reference the secret key file, like so:

```yaml
services:
  web:
    image: registry.gitlab.com/storyteller-platform/storyteller:latest
    volumes:
      - ~/Documents/Storyteller:/data:rw
    environment:
      - STORYTELLER_SECRET_KEY_FILE=/run/secrets/secret_key
    ports:
      - "8001:8001"
    secrets:
      - secret_key

secrets:
  secret_key:
    file: ./STORYTELLER_SECRET_KEY.txt
```

---

## Permission management, running as a different user

:::note

This is a slightly advanced topic. If you don't know what `UID` and `GID` are,
you probably don't need to worry about it!

:::

Storyteller by default runs as the `storyteller` user with `UID` and `GID`
`1000` in the container. If you want to run it as a different user for reasons,
you can set the `PUID` and `PGID` environment variables.

```yaml
services:
  web:
    image: registry.gitlab.com/storyteller-platform/storyteller:latest
    volumes:
      - ~/Documents/Storyteller:/data:rw
    environment:
      - STORYTELLER_SECRET_KEY_FILE=/run/secrets/secret_key
      - PUID=1001
      - PGID=1001
    ports:
      - "8001:8001"
    secrets:
      - secret_key

secrets:
  secret_key:
    file: ./STORYTELLER_SECRET_KEY.txt
```

We do this by first starting the container as root, making sure the
`storyteller` user in the container can access configuration on internal files
necessary for the container to run, and then dropping privileges to the
`storyteller` user.

What we cannot (or rather, will not!) do is change the ownership of any other
volumes mounted into the container, such as your books library. This means you
should be cautious about changing the `PUID` and `PGID` environment variables:
you need to make sure that those `UID` and `GID` are able to to access your book
library.

:::info{title="Example"}

Your docker file looks something like this:

```yaml
services:
  web:
    image: registry.gitlab.com/storyteller-platform/storyteller:latest
    volumes:
      # storyteller's internal data directory: this is where it stores its database, covers, transcriptions, and any ebooks and audiobooks you upload to it.
      - ~/Documents/Storyteller:/data:rw
      # another folder where you store books you want storyteller to auto-import from.
      - ~/Files/Books:/library:rs
    environment:
      - STORYTELLER_SECRET_KEY_FILE=/run/secrets/secret_key
      - PUID=1001
      - PGID=1001
```

:::

:::danger

Do NOT set `user:` in `compose.yaml`, or use `-u/--user` with `docker run`!

Storyteller expects to be in control of assigning the uid/gid of the
`storyteller` user, and cannot handle any ownership issues that may arise from
starting the container as a non-root user. It is extremly likely you will end up
with permission issues in your `/data` volume this way.

If you think you know better, you can set the `FORCE_USER_SETTING=1` environment
variable to allow this.

:::

---

## Additional env variables for configuration

Storyteller can be configured with a number of additional environment variables.

<!-- AUTO-GENERATED-ENV-VARS-START -->

| Variable Name                                 | Description                                                                                                                                         | Default                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| AUTH_URL                                      | [Required for OAuth](https://storyteller-platform.gitlab.io/storyteller/docs/settings#setting-the-auth_url-environment-variable)                    | N/A                                                  |
| ENABLE_WEB_READER                             | No longer used. The web reader is always on.                                                                                                        | -                                                    |
| FORCE_USER_SETTING                            | Set to `true` to allow _starting_ the container as a non-root user.                                                                                 | -                                                    |
| HARDCOVER_API_TOKEN                           | Hardcover API token used when none has been saved through the settings UI.                                                                          | N/A                                                  |
| PGID                                          | The gid of the user to run Storyteller as.                                                                                                          | `1000`                                               |
| PUID                                          | The uid of the user to run Storyteller as.                                                                                                          | `1000`                                               |
| READIUM_PORT                                  | Port for the Readium server.                                                                                                                        | `8002`                                               |
| STORYTELLER_ASSETS_DIR                        | Directory where Storyteller stores its library-managed files (synced books, audio, covers).                                                         | `STORYTELLER_DATA_DIR/assets`                        |
| STORYTELLER_CONFIG                            | [Path to a JSON configuration file.](#declarative-configuration) Settings in this file override database settings and cannot be changed via the UI. | N/A                                                  |
| STORYTELLER_DATA_DIR                          | Directory where Storyteller will store its data.                                                                                                    | Current Directory (`/data` in container)             |
| STORYTELLER_DB_DIR                            | Directory where Storyteller will store its database files.                                                                                          | `STORYTELLER_DATA_DIR`                               |
| STORYTELLER_DB_FILENAME                       | Filename for the Storyteller database.                                                                                                              | `storyteller.db`                                     |
| STORYTELLER_DEMO_MODE                         | Enable demo mode by setting to `true`. (Used for [demo-storyteller.elfhosted.com](https://demo-storyteller.elfhosted.com))                          | `false`                                              |
| STORYTELLER_INITIAL_AUDIO_CODEC               | Initial audio codec to use. Options are `mp3`, `aac`, `opus`, `opus-16`, `opus-24`, `opus-32`, `opus-64`, `opus-96`.                                | N/A                                                  |
| STORYTELLER_LOG_LEVEL                         | Log level for Storyteller. Options are `error`, `warn`, `info`, `debug`, `trace`.                                                                   | `info`                                               |
| STORYTELLER_MAX_UPLOAD_CHUNK_SIZE             | Upload chunk size limit in megabytes.                                                                                                               | `10` (10 MB)                                         |
| STORYTELLER_PASSWORD_RESET_EXPIRATION_MINUTES | Number of minutes a password reset link remains valid before it expires.                                                                            | `60`                                                 |
| STORYTELLER_SCRATCH_DIR                       | Directory where Storyteller stores temporary working files (epub extraction, audio conversion, alignment scratch). Cleared on every startup.        | `STORYTELLER_DATA_DIR/tmp`                           |
| STORYTELLER_SECRET_KEY                        | The [secret key](#secrets) for the instance. Storyteller makes one if neither this nor STORYTELLER_SECRET_KEY_FILE is set.                          | N/A                                                  |
| STORYTELLER_SECRET_KEY_FILE                   | Path to a file containing the [secret key](#secrets) for the instance.                                                                              | N/A (`STORYTELLER_DATA_DIR/secret.key` in container) |
| STORYTELLER_SNAPSHOT_DIR                      | Directory where the watcher stores its parcel-watcher snapshots.                                                                                    | `STORYTELLER_DATA_DIR/.autoimport/watcher-snapshots` |
| STORYTELLER_WHISPER_VARIANT                   | Selects the default device for speech models (e.g. linux-x64-cpu, linux-x64-cuda-12.9.0). Set automatically by Docker builds.                       | N/A                                                  |

<!-- AUTO-GENERATED-ENV-VARS-END -->

---

## Declarative configuration

Settings can be managed via a JSON file instead of the web UI. Set
`STORYTELLER_CONFIG` to the path of your configuration file:

```yaml
environment:
  - STORYTELLER_CONFIG=/config/storyteller.json
```

The configuration file contains any settings you want to override. You can
export your current settings as a starting point using the "Export as JSON"
button on the Settings page.

```json
{
  "libraryName": "My Library",
  "webUrl": "https://storyteller.example.com",
  "ctcEngine": "ctc-local"
}
```

Settings in the configuration file override database values, cannot be changed
through the UI, and are validated on startup.

### Secrets

For sensitive values, append `_file` to any setting name to read the value from
a file. This works well with Docker or Kubernetes secrets:

```json
{
  "smtpPassword_file": "/run/secrets/smtp_password",
  "authProviders": [
    {
      "kind": "custom",
      "name": "Authelia",
      "clientSecret_file": "/run/secrets/oidc_secret"
    }
  ]
}
```

---

## Now what?

To create your admin account and get started, head to http://localhost:8001 in a
browser on the server computer and continue on to the
[settings documentation](./settings.md)!

Once your service is up and running, you can start [adding](./adding.md),
[aligning](./aligning.md), [organizing](./organizing.md) and
[reading](./playing.md) all of your books and audiobooks!

---
