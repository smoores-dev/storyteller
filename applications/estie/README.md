# estie

`estie` is a command-line application for aligning audiobooks and EPUBs. With
it, you can generate CTC emissions, install models, and run an
emissions-generation HTTP server. It produces EPUB 3 publications with Media
Overlays or Readium Guided Navigation Packages.

## Installation

Node.js 24 or newer is required. Install and run it with npm:

```sh
npx estie@latest --help
```

`ffmpeg` and `ffprobe` must be available on `PATH` for audio processing and the
server. On Windows, the Microsoft Visual C++ Redistributable is also required by
the inference runtime.

## Quick start

Run the full alignment pipeline:

```sh
estie \
  --audiobook ./peter-and-wendy/audiobook \
  --epub "./peter-and-wendy/text/Peter and Wendy.epub" \
  --emissions ./cache/peter-and-wendy/emissions \
  --output "./peter-and-wendy/aligned/Peter and Wendy (readaloud).epub"
```

The pipeline processes audio when needed, generates emissions, marks up the EPUB
when required, and aligns the text. Use `--help` for all pipeline flags and
examples, or `estie help [subcommand]` for one command.

## Commands

| Command                | Purpose                                             |
| ---------------------- | --------------------------------------------------- |
| `estie process`        | Transcode an audiobook directory.                   |
| `estie emit`           | Generate CTC emissions locally or through a server. |
| `estie markup`         | Add sentence or word elements to an EPUB.           |
| `estie align`          | Align an EPUB with an audiobook and emissions.      |
| `estie snapshot`       | Write a human-readable alignment snapshot.          |
| `estie upgrade-epub`   | Upgrade an EPUB 2 file to EPUB 3.                   |
| `estie serve`          | Run the emissions HTTP server.                      |
| `estie models list`    | List model families and installed packages.         |
| `estie models install` | Install a CTC model package.                        |

### Process

```sh
estie process [--parallel 1] [--codec copy] INPUT OUTPUT
```

The default `--codec copy` remuxes without re-encoding. Use `--codec` and
`--bitrate` to choose a target encoding. Tags, chapters, and cover art are
preserved.

### Emit

```sh
estie emit \
  --model quartznet15x5 --language en --device mlx --dtype fp16 \
  ./audiobook ./emissions
```

Emissions can also be generated through a server:

```sh
estie emit \
  --server-url http://192.168.1.20:8765 \
  --server-api-key <key> \
  ./audiobook ./emissions
```

The default model is `mms`; the default device is `auto`. CPU runs use `fp32`.

### Upgrade, markup, and align

```sh
estie upgrade-epub --remove-ncx input.epub input-v3.epub

estie markup --granularity word --language en input-v3.epub markedup.epub

estie align \
  --audiobook ./audiobook \
  --epub ./markedup.epub \
  --emissions ./emissions \
  --output ./aligned.epub
```

`--text-ref` defaults to `id-fragment` and `--out-format` defaults to `epub`.

`--text-ref` can be set to `text-fragment` and skip the markup step entirely,
but no reading systems currently support this.

`--out-format` can be set to `gnp`, which will produce a Readium Guided
Navigation Package (a Readium Web Publication that contains _only_ Guided
Navigation Documents). This is meant to be loaded alongside the marked up EPUB
and audiobook to provide readaloud functionality, but almost no reading systems
support it yet.

### Snapshot upgrade

```sh
estie snapshot --epub ./aligned.epub --emissions ./emissions ./snapshot.txt
```

## Shared flags

| Flag                         | Default    | Description                                    |
| ---------------------------- | ---------- | ---------------------------------------------- |
| `--no-progress`              | off        | Disable the progress bar.                      |
| `--log-level <type>`         | `silent`   | `silent`, `debug`, `info`, `warn`, or `error`. |
| `--time`                     | off        | Print timing statistics.                       |
| `--language <locale>`        | –          | BCP 47 language tag for the audio.             |
| `--granularity <type>`, `-g` | `sentence` | `word` or `sentence`.                          |
| `--autoupgrade`, `-u`        | off        | Automatically upgrade EPUB 2 inputs.           |
| `--remove-ncx`               | off        | Remove NCX and guide elements during upgrade.  |

## Server

Start the emissions server with an API key:

```sh
estie serve --api-key <a-long-random-string>
```

The key is read from `--api-key`, then `ESTIE_API_KEY`, then
`GHOST_STORY_API_KEY`. If no key is supplied, `estie` prints a command
containing a newly generated key.

The server defaults to `0.0.0.0:8765`, uses the `auto` device, and keeps 10 GB
of uploaded audio in its cache. Use `--host`, `--port`/`-p`, `--device`/`-d`,
`--model-dir`, `--batch-size`, `--concurrency`, `--ffmpeg`, `--ffprobe`, and
`--cache-size` to customize it. `STORYTELLER_WHISPER_VARIANT` can provide a
device hint; otherwise `estie` checks for `nvidia-smi` before choosing a device.

The server exposes `/v1/capabilities`, `/v1/models`, `/v1/files`, `/v1/uploads`,
and the emission job routes. Its OpenAPI document is available at
`/openapi.json`.

For resumable uploads, use tus 1.0.0 at `/v1/uploads`. Send `Upload-Length` and
`Upload-Metadata` when creating an upload. The metadata must include `sha256`
(the lowercase SHA-256 of the complete file) and may include `ext` (such as
`.mp3`). Use `PATCH` with `Upload-Offset` to send chunks, and `HEAD` to check
the offset. After the final chunk, the server verifies the hash and makes the
file available at `/v1/files/:sha256`. Incomplete uploads expire one hour after
creation.

## Models

List families, languages, and installed packages:

```sh
estie models list
```

Install the default `mms` model (which is multilingual), or choose a family,
language, and device:

```sh
estie models install
estie models install quartznet15x5 --language en --device cpu --force
```

## Standalone executables

Install or update estie in your user bin directory on macOS or Linux:

```sh
curl https://storyteller.sh/install-estie.sh | bash
```

On Windows, run this in PowerShell:

```powershell
irm https://storyteller.sh/install-estie.ps1 | iex
```

The scripts download the latest stable binary and verify its checksum when
GitLab provides one. On Linux with an NVIDIA GPU, the Bash installer asks
whether to use CUDA or non-CUDA. Without an interactive terminal, it uses
non-CUDA. If your shell cannot find `estie` afterward, follow the PATH
instructions printed by the installer.

For manual downloads, the latest stable SEA binaries are available directly from
GitLab's generic package registry. For example, download the Linux x64 binary
with:

<https://gitlab.com/api/v4/projects/storyteller-platform%2Fstoryteller/packages/generic/estie/latest/estie-linux-x64>

Replace `estie-linux-x64` with `estie-darwin-arm64`, `estie-linux-arm64`,
`estie-linux-x64-cuda`, or `estie-windows-x64.exe` as appropriate. The `latest`
package is updated only for stable estie releases; prerelease binaries remain
available through their versioned release assets. Make the downloaded file
executable with `chmod +x` on macOS and Linux.

## Development

```sh
yarn workspace estie dev --help
yarn workspace estie test
yarn workspace estie build
yarn workspace estie compile
```

The `dev` command uses the `@storyteller` condition so workspace libraries
resolve to their TypeScript sources rather than potentially stale `dist` output.
