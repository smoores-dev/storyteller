#!/usr/bin/env node

console.error(
  `The ghost-story CLI has moved to estie.
To keep using the old CLI, pin @storyteller/ghost-story@0.3.5:
  npx @storyteller/ghost-story@0.3.5 --help
See the estie documentation: https://storyteller.sh/libraries/estie`,
)
process.exitCode = 1
