import { execSync } from "node:child_process"
import { join } from "node:path"

import { getPluginConfiguration } from "@yarnpkg/cli"
import { Project, Configuration, type Workspace } from "@yarnpkg/core"
import { npath } from "@yarnpkg/fslib"

const startingCwd = npath.toPortablePath(process.cwd())

const configuration = await Configuration.find(
  startingCwd,
  getPluginConfiguration(),
)
const { project } = await Project.find(configuration, startingCwd)

const upgradedWorkspaces: Workspace[] = []

for (const workspace of project.workspaces) {
  if (!workspace.manifest.version) continue

  const diff = execSync(
    `git diff HEAD^ -- ${join(workspace.relativeCwd, "package.json")}`,
    {
      encoding: "utf-8",
    },
  )
  const hasBeenUpgraded = /^\+\s*"version":/gm.test(diff)
  if (hasBeenUpgraded) upgradedWorkspaces.push(workspace)
}

const scheduledRelease = execSync("git log -1 --format=%B", {
  encoding: "utf-8",
}).includes("Scheduled-Release: true")

const head = execSync("git rev-parse HEAD", { encoding: "utf-8" }).trim()

for (const workspace of upgradedWorkspaces) {
  const version = workspace.manifest.version!
  const shortName = workspace.manifest.name!.name

  const tagName = `${shortName}-v${version}`
  const existingTag = execSync(`git tag -l ${tagName}`, {
    encoding: "utf-8",
  }).trim()
  if (existingTag) {
    const existingSha = execSync(`git rev-list -n 1 ${tagName}`, {
      encoding: "utf-8",
    }).trim()
    if (existingSha !== head) {
      throw new Error(`Refusing to overwrite ${tagName} at a different commit`)
    }
    if (scheduledRelease) {
      const message = execSync(`git tag -l --format='%(contents)' ${tagName}`, {
        encoding: "utf-8",
      }).trim()
      if (message !== "scheduled-release") {
        throw new Error(
          `Refusing to overwrite ${tagName} with different metadata`,
        )
      }
    }
    execSync(`git push origin tag ${tagName}`)
    continue
  }

  const annotation = scheduledRelease ? "-a -m scheduled-release " : ""
  execSync(`git tag ${annotation}${tagName}`)
  execSync(`git push origin tag ${tagName}`)
}
