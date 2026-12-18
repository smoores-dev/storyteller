import assert from "node:assert/strict"

import React, { type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, it } from "vitest"

import type { StudioConfig } from "../config"
import type { GitLabProject, GitLabUser } from "../gitlab/client"
import { type Workspace, isTrustedProject } from "../model/workspace"
import { Preview, type StudioAdapter } from "../ui/Preview"

const config: StudioConfig = {
  gitlab: { baseUrl: "https://gitlab.com", projectPath: "a/b", appId: null },
  defaultBranch: "main",
  docsRoot: "applications/docs",
  contentRoots: ["docs"],
  staticRoot: "static",
  editPath: "/edit",
}

const upstream: GitLabProject = {
  id: 1,
  path_with_namespace: "a/b",
  name: "b",
  default_branch: "main",
  web_url: "https://gitlab.com/a/b",
  visibility: "public",
  namespace: { id: 10, path: "a", kind: "group" },
}

const alice: GitLabUser = {
  id: 7,
  username: "alice",
  name: "Alice",
  avatar_url: null,
  web_url: "https://gitlab.com/alice",
}

function fork(
  id: number,
  owner: string,
  kind = "user",
  forkedFrom: number | null = upstream.id,
): GitLabProject {
  return {
    ...upstream,
    id,
    path_with_namespace: `${owner}/b`,
    web_url: `https://gitlab.com/${owner}/b`,
    namespace: { id: 100 + id, path: owner, kind },
    forked_from_project:
      forkedFrom === null
        ? undefined
        : { id: forkedFrom, path_with_namespace: "a/b" },
  }
}

function workspace(
  user: GitLabUser | null,
  forks: GitLabProject[] = [],
  canPushUpstream = false,
): Workspace {
  return {
    upstream,
    explicit: null,
    user,
    canPushUpstream,
    forks,
    fork: forks[0] ?? null,
  }
}

describe("isTrustedProject", () => {
  it("trusts upstream whether or not anyone is signed in", () => {
    assert.equal(isTrustedProject(workspace(null), upstream), true)
    assert.equal(isTrustedProject(workspace(alice), upstream), true)
    assert.equal(
      isTrustedProject(workspace(null), {
        ...upstream,
        path_with_namespace: "A/B",
      }),
      true,
    )
  })

  it("trusts a fork of upstream in the signed-in user's namespace", () => {
    const own = fork(2, "alice")
    assert.equal(isTrustedProject(workspace(alice, [own]), own), true)
    assert.equal(isTrustedProject(workspace(alice, [], true), own), true)
  })

  it("trusts no fork when signed out", () => {
    assert.equal(isTrustedProject(workspace(null), fork(2, "alice")), false)
  })

  it("does not trust a fork owned by someone else", () => {
    const other = fork(3, "mallory")
    assert.equal(isTrustedProject(workspace(alice), other), false)
    assert.equal(isTrustedProject(workspace(alice, [], true), other), false)
  })

  it("does not trust a group fork even when GitLab lists it as owned", () => {
    const shared = fork(4, "mallory-group", "group")
    assert.equal(isTrustedProject(workspace(alice, [shared]), shared), false)
    const lookalike = fork(8, "alice", "group")
    assert.equal(
      isTrustedProject(workspace(alice, [lookalike]), lookalike),
      false,
    )
  })

  it("does not trust a project in the user's namespace that is not a fork of upstream", () => {
    assert.equal(
      isTrustedProject(workspace(alice), fork(5, "alice", "user", null)),
      false,
    )
    assert.equal(
      isTrustedProject(workspace(alice), fork(6, "alice", "user", 99)),
      false,
    )
  })
})

describe("Preview trust gate", () => {
  const adapter: StudioAdapter = {
    pipeline: { remark: [], remarkLast: [], rehype: [] },
    components: {},
    PreviewFrame: ({ children }: { children: ReactNode }) =>
      React.createElement("article", null, children),
  }
  const render = (trusted: boolean, source: string) =>
    renderToStaticMarkup(
      React.createElement(Preview, {
        source,
        file: "docs/evil.mdx",
        config,
        adapter,
        location: {
          file: "docs/evil.mdx",
          branch: "main",
          mode: "view",
          project: "mallory/b",
        },
        trusted,
        onNavigate: () => undefined,
      }),
    )

  it("shows untrusted content as escaped source with a notice", () => {
    const html = render(
      false,
      "# Hi\n\n<script>alert(1)</script>\n\n{localStorage.clear()}",
    )
    assert.match(html, /Previews are off for content from other projects/)
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
    assert.match(html, /\{localStorage\.clear\(\)\}/)
    assert.doesNotMatch(html, /<script>/)
  })

  it("leaves trusted content to the compiler without the notice", () => {
    const html = render(true, "# Hi")
    assert.doesNotMatch(html, /Previews are off/)
    assert.doesNotMatch(html, /<pre/)
    assert.match(html, /<article>/)
  })
})
