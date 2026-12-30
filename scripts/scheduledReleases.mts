import { spawnSync } from "node:child_process"
import { writeFileSync } from "node:fs"

type DeferredRelease = {
  ident: string
  version: string
}

type PackageRelease = {
  ident: string
  prefix: "web" | "estie"
  tag: string
  version: string
}

type BaseImagePlan = {
  required: boolean
  refSha: string
  shortSha: string
}

type RunOptions = {
  capture?: boolean
}

type BaseImageMode = "nightly" | "stable"

const BASE_IMAGE_PATHS = [
  "Dockerfile.base",
  "scripts/install-cuda.sh",
  "scripts/install-node.sh",
]
const PACKAGE_PREFIXES = new Map<string, "web" | "estie">([
  ["@storyteller/web", "web"],
  ["estie", "estie"],
])
// Duplicate scheduled image tags use this exact annotated-tag message so their
// image jobs can no-op without suppressing npm or GitLab release jobs.
const SCHEDULED_TAG_MESSAGE = "scheduled-release"

const mode = process.argv[2]
if (mode !== "nightly" && mode !== "stable" && mode !== "prepare") {
  throw new Error(
    "Usage: yarn node ./scripts/scheduledReleases.mts nightly|stable|prepare",
  )
}

const environment = {
  ...process.env,
  GIT_CONFIG_COUNT: "3",
  GIT_CONFIG_KEY_0: "user.name",
  GIT_CONFIG_VALUE_0: "Storyteller CI",
  GIT_CONFIG_KEY_1: "user.email",
  GIT_CONFIG_VALUE_1: "ci@storyteller.local",
  GIT_CONFIG_KEY_2: "commit.gpgsign",
  GIT_CONFIG_VALUE_2: "false",
  // Applying workspace versions can update the lockfile as well as manifests.
  YARN_ENABLE_IMMUTABLE_INSTALLS: "false",
}

function run(
  command: string,
  args: string[],
  { capture = false }: RunOptions = {},
) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    env: environment,
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
  })

  if (result.error) throw result.error
  if (result.status !== 0) {
    if (capture) {
      process.stdout.write(result.stdout?.toString() ?? "")
      process.stderr.write(result.stderr?.toString() ?? "")
    }
    throw new Error(
      `${command} ${args.join(" ")} failed with exit code ${result.status ?? "unknown"}`,
    )
  }

  return {
    stdout: result.stdout?.toString() ?? "",
    stderr: result.stderr?.toString() ?? "",
  }
}

function getExitStatus(command: string, args: string[]): number {
  const result = spawnSync(command, args, {
    env: environment,
    stdio: "inherit",
  })
  if (result.error) throw result.error
  if (result.status === null) {
    throw new Error(`${command} ${args.join(" ")} was terminated by a signal`)
  }
  return result.status
}

function getDeferredReleases(): DeferredRelease[] {
  // This dry run resolves all deferred records without changing the checkout.
  const { stdout, stderr } = run(
    "yarn",
    ["version", "apply", "--all", "--dry-run", "--json"],
    { capture: true },
  )
  if (stderr) process.stderr.write(stderr)

  const releases = new Map<string, string>()
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed.startsWith("{")) continue

    const event = JSON.parse(trimmed) as {
      deferred?: unknown
      ident?: unknown
      newVersion?: unknown
    }
    if (
      event.deferred === true ||
      typeof event.ident !== "string" ||
      typeof event.newVersion !== "string"
    ) {
      continue
    }
    releases.set(event.ident, event.newVersion)
  }

  return Array.from(releases, ([ident, version]) => ({ ident, version }))
}

function getExistingNightlyTags(): Set<string> {
  const remote = run(
    "git",
    [
      "ls-remote",
      "--tags",
      "origin",
      "refs/tags/web-v*-nightly.*",
      "refs/tags/estie-v*-nightly.*",
    ],
    { capture: true },
  )
  const local = run(
    "git",
    ["tag", "--list", "web-v*-nightly.*", "estie-v*-nightly.*"],
    { capture: true },
  )

  const tags = new Set<string>()
  for (const output of [remote.stdout, local.stdout]) {
    for (const line of output.split("\n")) {
      const reference = line.trim().split(/\s+/).at(-1)
      if (!reference) continue
      const tag = reference.replace(/^refs\/tags\//, "").replace(/\^\{\}$/, "")
      if (tag) tags.add(tag)
    }
  }
  return tags
}

function getLocalTags(pattern: string): string[] {
  const { stdout } = run("git", ["tag", "--list", pattern], {
    capture: true,
  })
  return stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
}

function getLatestBaseTag(kind: "nightly" | "stable"): string | null {
  const pattern = kind === "nightly" ? "base-nightly-*" : "base-*"
  const tagPattern =
    kind === "nightly" ? /^base-nightly-[0-9a-f]+$/ : /^base-[0-9a-f]+$/
  let latest: { tag: string; distance: number } | null = null

  for (const tag of getLocalTags(pattern).filter((tag) =>
    tagPattern.test(tag),
  )) {
    const commit = run("git", ["rev-list", "-n", "1", tag], {
      capture: true,
    }).stdout.trim()
    const ancestorStatus = getExitStatus("git", [
      "merge-base",
      "--is-ancestor",
      commit,
      "HEAD",
    ])
    if (ancestorStatus === 1) continue
    if (ancestorStatus !== 0) {
      throw new Error(
        `Could not determine whether ${tag} is an ancestor of HEAD`,
      )
    }

    const distance = Number(
      run("git", ["rev-list", "--count", `${commit}..HEAD`], {
        capture: true,
      }).stdout.trim(),
    )
    if (!Number.isFinite(distance)) {
      throw new Error(`Could not determine the distance from ${tag} to HEAD`)
    }
    if (latest === null || distance < latest.distance) {
      latest = { tag, distance }
    }
  }

  return latest?.tag ?? null
}

function getRepositoryRoot(): string {
  const roots = run("git", ["rev-list", "--max-parents=0", "HEAD"], {
    capture: true,
  })
    .stdout.split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
  const root = roots[0]
  if (!root) throw new Error("Could not determine the repository root")
  return root
}

function hasBaseImageChangesSince(baseline: string): boolean {
  const status = getExitStatus("git", [
    "diff",
    "--quiet",
    baseline,
    "HEAD",
    "--",
    ...BASE_IMAGE_PATHS,
  ])
  if (status === 0) return false
  if (status === 1) return true
  throw new Error(`git diff --quiet failed with exit code ${status}`)
}

function getShortSha(ref = "HEAD"): string {
  const commit = run("git", ["rev-list", "-n", "1", ref], {
    capture: true,
  }).stdout.trim()
  const shortSha = run("git", ["rev-parse", "--short", commit], {
    capture: true,
  }).stdout.trim()
  if (!shortSha) throw new Error(`Could not determine the short SHA for ${ref}`)
  return shortSha
}

function ensureGitTag(tag: string, message?: string) {
  const head = run("git", ["rev-parse", "HEAD"], {
    capture: true,
  }).stdout.trim()
  if (getLocalTags(tag).includes(tag)) {
    const existing = run("git", ["rev-list", "-n", "1", tag], {
      capture: true,
    }).stdout.trim()
    if (existing !== head) {
      throw new Error(
        `Refusing to overwrite ${tag}: it points to ${existing}, not ${head}`,
      )
    }
    if (message !== undefined) {
      const existingMessage = run(
        "git",
        ["tag", "-l", "--format=%(contents)", tag],
        { capture: true },
      ).stdout.trim()
      if (existingMessage !== message.trim()) {
        throw new Error(`Refusing to overwrite ${tag} with different metadata`)
      }
    }
    console.log(`Tag ${tag} already exists at HEAD.`)
  } else {
    const args =
      message === undefined
        ? ["tag", tag, "HEAD"]
        : ["tag", "-a", "-m", message, tag, "HEAD"]
    run("git", args)
    console.log(`Created ${tag}.`)
  }
  run("git", ["push", "origin", `refs/tags/${tag}`])
}

function planBaseImage(mode: BaseImageMode): BaseImagePlan {
  // Baselines and existing-tag checks need tags that may not be in a shallow clone.
  run("git", ["fetch", "origin", "--tags", "--prune"])

  const nightlyTag = mode === "nightly" ? getLatestBaseTag("nightly") : null
  const stableTag = getLatestBaseTag("stable")
  const baselineTag = nightlyTag ?? stableTag
  const baseline = baselineTag ?? getRepositoryRoot()
  const required = hasBaseImageChangesSince(baseline)
  const shortSha = getShortSha()

  if (required) {
    ensureGitTag(`base-nightly-${shortSha}`, SCHEDULED_TAG_MESSAGE)
    if (mode === "stable") {
      ensureGitTag(`base-${shortSha}`, SCHEDULED_TAG_MESSAGE)
    }
  }

  return {
    required,
    refSha: required ? shortSha : baselineTag ? getShortSha(baselineTag) : "",
    shortSha,
  }
}

function nightlyBase(version: string): string {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+]|$)/.exec(version)
  if (!match)
    throw new Error(`Cannot create a nightly tag for version ${version}`)
  return match.slice(1, 4).join(".")
}

function getNightlyPackages(releases: DeferredRelease[]): PackageRelease[] {
  const existingTags = getExistingNightlyTags()
  const packages: PackageRelease[] = []

  for (const release of releases) {
    const prefix = PACKAGE_PREFIXES.get(release.ident)
    if (!prefix) continue

    const base = nightlyBase(release.version)
    const tagPrefix = `${prefix}-v${base}-nightly.`
    let sequence = 1
    for (const tag of existingTags) {
      if (!tag.startsWith(tagPrefix)) continue
      const suffix = tag.slice(tagPrefix.length)
      if (!/^\d+$/.test(suffix)) continue
      sequence = Math.max(sequence, Number(suffix) + 1)
    }

    const tag = `${tagPrefix}${sequence}`
    const version = `${base}-nightly.${sequence}`
    ensureGitTag(tag, SCHEDULED_TAG_MESSAGE)
    existingTags.add(tag)
    packages.push({ ident: release.ident, prefix, tag, version })
  }

  return packages
}

function getStablePackages(releases: DeferredRelease[]): PackageRelease[] {
  return releases.flatMap((release) => {
    const prefix = PACKAGE_PREFIXES.get(release.ident)
    if (!prefix) return []
    return [
      {
        ident: release.ident,
        prefix,
        tag: `${prefix}-v${release.version}`,
        version: release.version,
      },
    ]
  })
}

function parseKeyValues(content: string): Map<string, string> {
  const values = new Map<string, string>()
  for (const line of content.split("\n")) {
    const match = /^([a-z_]+)=(.*)$/.exec(line.trim())
    if (match?.[1] !== undefined && match[2] !== undefined) {
      values.set(match[1], match[2])
    }
  }
  return values
}

function prepareUmbrellaRelease() {
  const values = parseKeyValues(process.env.CI_COMMIT_TAG_MESSAGE ?? "")
  const releaseMode = values.get("mode")
  const baseRequired = values.get("base_required")
  const hasPackages = values.get("has_packages")
  if (releaseMode !== "nightly" && releaseMode !== "stable") {
    throw new Error("Umbrella tag has an invalid or missing mode")
  }
  if (baseRequired !== "true" && baseRequired !== "false") {
    throw new Error("Umbrella tag has an invalid base_required value")
  }
  if (hasPackages !== "true" && hasPackages !== "false") {
    throw new Error("Umbrella tag has an invalid has_packages value")
  }

  const releaseEnvironment = {
    RELEASE_MODE: releaseMode,
    BASE_REQUIRED: baseRequired,
    RELEASE_BASE_REF_SHA: values.get("base_ref_sha") ?? "",
    HAS_PACKAGES: hasPackages,
    WEB_TAG: values.get("web_tag") ?? "",
    WEB_VERSION: values.get("web_version") ?? "",
    ESTIE_TAG: values.get("estie_tag") ?? "",
    ESTIE_VERSION: values.get("estie_version") ?? "",
  }
  for (const [key, value] of Object.entries(releaseEnvironment)) {
    if (!/^[A-Za-z0-9_.-]*$/.test(value)) {
      throw new Error(`Unsafe value for ${key} in umbrella tag metadata`)
    }
  }

  writeFileSync(
    "release.env",
    `${Object.entries(releaseEnvironment)
      .map(([key, value]) => `${key}=${value}`)
      .join("\n")}\n`,
  )
  console.log("Wrote release.env from the umbrella tag metadata.")
}

function getNextUmbrellaSequence(mode: BaseImageMode): number {
  const remote = run(
    "git",
    ["ls-remote", "--tags", "origin", `refs/tags/release-${mode}-*`],
    { capture: true },
  )
  const local = run("git", ["tag", "--list", `release-${mode}-*`], {
    capture: true,
  })
  const pattern = new RegExp(`^release-${mode}-[0-9a-f]+-(\\d+)$`)
  let maximum = 0

  for (const output of [remote.stdout, local.stdout]) {
    for (const line of output.split("\n")) {
      const reference = line.trim().split(/\s+/).at(-1)
      if (!reference) continue
      const tag = reference.replace(/^refs\/tags\//, "").replace(/\^\{\}$/, "")
      const match = pattern.exec(tag)
      if (match) maximum = Math.max(maximum, Number(match[1]))
    }
  }
  return maximum + 1
}

// Job rules run before artifacts exist, so the umbrella plan travels in the
// annotated tag message and is converted to release.env by prepare-release.
function createUmbrellaTag(
  mode: BaseImageMode,
  base: BaseImagePlan,
  packages: PackageRelease[],
  hasPackages: boolean,
) {
  const sequence = getNextUmbrellaSequence(mode)
  const tag = `release-${mode}-${base.shortSha}-${sequence}`
  const web = packages.find((pkg) => pkg.prefix === "web")
  const estie = packages.find((pkg) => pkg.prefix === "estie")
  const message = [
    `mode=${mode}`,
    `base_required=${base.required}`,
    `base_ref_sha=${base.refSha}`,
    `has_packages=${hasPackages}`,
    `web_tag=${web?.tag ?? ""}`,
    `web_version=${web?.version ?? ""}`,
    `estie_tag=${estie?.tag ?? ""}`,
    `estie_version=${estie?.version ?? ""}`,
  ].join("\n")
  ensureGitTag(tag, message)
  console.log(`Created umbrella release tag ${tag}.`)
}

function applyPackageReleases(releases: DeferredRelease[]): boolean {
  console.log(
    `Applying deferred version bumps for ${releases
      .map((release) => release.ident)
      .join(", ")}.`,
  )
  run("yarn", ["version", "apply", "--all"])
  run("git", ["add", "-A"])

  const diff = spawnSync("git", ["diff", "--cached", "--quiet"], {
    env: environment,
    stdio: "inherit",
  })
  if (diff.error) throw diff.error
  if (diff.status === 0) {
    console.log("Yarn produced no changes; skipping the package commit.")
    return false
  }
  if (diff.status !== 1) {
    throw new Error(
      `git diff --cached --quiet failed with exit code ${diff.status}`,
    )
  }

  run("git", ["commit", "-m", "release\n\nScheduled-Release: true"])
  console.log(
    "Committed the version bump; the umbrella finalizer will push main and create tags.",
  )
  return true
}

function planNightlyRelease() {
  const releases = getDeferredReleases()
  const base = planBaseImage("nightly")
  const packages = getNightlyPackages(releases)
  if (!base.required && packages.length === 0) {
    console.log("No nightly package or base-image work; skipping release.")
    return
  }
  createUmbrellaTag("nightly", base, packages, packages.length > 0)
}

function planStableRelease() {
  const releases = getDeferredReleases()
  const hasPackages =
    releases.length > 0 ? applyPackageReleases(releases) : false
  const base = planBaseImage("stable")
  const packages = hasPackages ? getStablePackages(releases) : []
  if (!hasPackages && !base.required) {
    console.log("No stable package or base-image work; skipping release.")
    return
  }
  createUmbrellaTag("stable", base, packages, hasPackages)
}

if (mode === "prepare") {
  prepareUmbrellaRelease()
} else if (mode === "nightly") {
  planNightlyRelease()
} else {
  planStableRelease()
}
