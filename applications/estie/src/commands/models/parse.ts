import {
  argument,
  choice,
  command,
  constant,
  message,
  object,
  option,
  optional,
  or,
  withDefault,
} from "@optique/core"
import { string } from "@optique/core/valueparser"

import { CTC_DEVICES } from "@storyteller/ghost-story/constants"

const listCommand = command(
  "list",
  object({
    action: constant("models"),
    operation: constant("list"),
  }),
  { description: message`List CTC model families and installed packages.` },
)

const installCommand = command(
  "install",
  object({
    action: constant("models"),
    operation: constant("install"),
    family: optional(
      argument(string({ metavar: "FAMILY" }), {
        description: message`Model family, for example mms or quartznet15x5`,
      }),
    ),
    force: withDefault(
      option("--force", "-f", {
        description: message`Re-download files that are already installed`,
      }),
      false,
    ),
    device: withDefault(
      option("--device", "-d", choice(CTC_DEVICES), {
        description: message`Device the CTC model will run on`,
      }),
      "auto",
    ),
    language: optional(
      option("--language", string({ metavar: "LANGUAGE" }), {
        description: message`Language of the CTC model, for example en or de`,
      }),
    ),
  }),
  {
    description: message`Install a CTC model package.`,
  },
)

export const modelsCommand = command(
  "models",
  or(listCommand, installCommand),
  {
    description: message`Manage CTC models.`,
  },
)
