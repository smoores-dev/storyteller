# @storyteller/ghost-story

A library for CTC emissions, audio processing, model management, and remote
emission clients for the Storyteller platform.

## Installation

```sh
npm install @storyteller/ghost-story
```

Node.js 24 or newer is required. `ffmpeg` and `ffprobe` must be available on
`PATH` for local audio processing.

## Usage

The main entry point exports audio, emissions, model loading, and remote client
APIs:

```ts
import {
  emit,
  loadCtcModel,
  resolveCtcRun,
  emitRemote,
  fetchEmissionCapabilities,
} from "@storyteller/ghost-story"
```

The package also provides focused entry points:

- `./models`: model directories, installation, and installation checks.
- `./protocol`: protocol version, schemas, and protocol types.
- `./emission-client`: remote emission client APIs and types.
- `./emission-encoding`: emissions encoding and decoding helpers.
- `./constants`: CTC devices, model families, variants, and language data.
- `./vad`: voice activity detection APIs.

The `estie` package provides the CLI and HTTP server for these libraries; see
[`estie`](../../applications/estie/README.md).

### Remote uploads

`uploadFile` uses resumable tus uploads when the estie server supports them and
falls back to a raw PUT for older servers. Set `maxChunkSize` on `CtcServer` to
limit each tus request in bytes. When it is `null`, the tus client's default
chunk sizing is used.

## Development

This package lives in the
[Storyteller monorepo](https://gitlab.com/storyteller-platform/storyteller). See
the
[development guides](https://storyteller-platform.dev/docs/category/development)
for setup and contribution instructions.

## Credits

Based on [echogarden](https://github.com/echogarden-project/echogarden),
developed by Rotem Dan (IPA: /ˈʁɒːtem ˈdän/).

## License

GNU General Public License v3. Licenses for components, models, and other
dependencies are detailed on [this page](docs/Licenses.md).
