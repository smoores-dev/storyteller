#!/usr/bin/env node

console.error(
  `The stalign CLI has moved to estie.
To keep using the old CLI, pin @storyteller/align@0.2.19:
  npx @storyteller/align@0.2.19 --help
See the estie documentation: https://storyteller.sh/libraries/estie`,
)
process.exitCode = 1
