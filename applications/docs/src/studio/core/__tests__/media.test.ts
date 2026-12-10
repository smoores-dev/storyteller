import assert from "node:assert/strict"

import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, it } from "vitest"

import { type StudioConfig, fileKind, listedRoots } from "../config"
import { mediaDestinations } from "../images/naming"
import { compileMarkdown } from "../mdx/compile"
import {
  isPlayableVideo,
  mediaKindOf,
  mediaSnippet,
  sizeWarning,
} from "../media"
import { FileTree } from "../ui/FileTree"
import { UploadDialog } from "../ui/dialogs"

const config: StudioConfig = {
  gitlab: { baseUrl: "https://gitlab.com", projectPath: "a/b", appId: null },
  defaultBranch: "main",
  docsRoot: "applications/docs",
  contentRoots: ["docs"],
  staticRoot: "static",
  editPath: "/edit",
}

const MB = 1024 * 1024

function fakeFile(name: string, type: string, size: number) {
  return new File([new Uint8Array(size)], name, { type })
}

describe("media kinds", () => {
  it("classifies files", () => {
    assert.equal(fileKind("static/video/demo.mp4"), "video")
    assert.equal(fileKind("static/video/demo.webm"), "video")
    assert.equal(fileKind("docs/shot.webp"), "image")
    assert.equal(fileKind("docs/page.mdx"), "markdown")
    assert.equal(fileKind("static/file.pdf"), "other")
    assert.deepEqual(listedRoots(config), [
      "applications/docs/docs",
      "applications/docs/static/img",
      "applications/docs/static/video",
    ])
  })

  it("only treats mp4 and webm as playable", () => {
    const mov = fakeFile("clip.mov", "video/quicktime", 10)
    assert.equal(mediaKindOf(mov), "video")
    assert.equal(isPlayableVideo(mov), false)
    assert.equal(isPlayableVideo(fakeFile("clip.mp4", "video/mp4", 10)), true)
    assert.equal(isPlayableVideo(fakeFile("clip.webm", "", 10)), true)
    assert.equal(mediaKindOf(fakeFile("notes.pdf", "application/pdf", 1)), null)
  })

  it("warns about large files per kind", () => {
    assert.equal(sizeWarning(fakeFile("a.mp4", "video/mp4", 4 * MB)), null)
    assert.match(
      sizeWarning(fakeFile("a.mp4", "video/mp4", 6 * MB)) ?? "",
      /6\.0 MB is large for a video/,
    )
    assert.match(
      sizeWarning(fakeFile("a.png", "image/png", 2 * MB)) ?? "",
      /large for an image/,
    )
    assert.equal(sizeWarning(fakeFile("a.png", "image/png", MB / 2)), null)
  })

  it("puts videos in static/video and inserts a video tag", () => {
    const destinations = mediaDestinations(
      config,
      "docs/guide/setup.md",
      "demo.mp4",
      "video",
    )
    assert.deepEqual(destinations, [
      {
        kind: "static",
        repoPath: "applications/docs/static/video/demo.mp4",
        markdownUrl: "/video/demo.mp4",
      },
    ])
    assert.equal(
      mediaSnippet("video", "/video/demo.mp4", "ignored"),
      '<video src="/video/demo.mp4" controls></video>',
    )
    assert.equal(mediaSnippet("image", "./a.png", "A"), "![A](./a.png)")
  })
})

describe("video preview", () => {
  for (const format of ["md", "mdx"] as const) {
    it(`resolves video sources in ${format}`, async () => {
      const result = await compileMarkdown(
        'Intro\n\n<video src="/video/demo.mp4" controls></video>\n',
        {
          format,
          resolveAsset: (url) => `studio-asset:${url}`,
          resolveLink: () => null,
        },
        { remark: [], remarkLast: [], rehype: [] },
      )
      assert.equal(result.ok, true)
      if (!result.ok) {
        return
      }

      const html = renderToStaticMarkup(
        React.createElement(result.Content, {
          components: {
            video: (props: { src?: string }) =>
              React.createElement("output", null, props.src),
          },
        }),
      )
      assert.match(html, /<output>studio-asset:\/video\/demo\.mp4<\/output>/)
    })
  }
})

describe("uploads", () => {
  it("warns about videos that will not play on the site", () => {
    const html = renderToStaticMarkup(
      React.createElement(UploadDialog, {
        directory: "docs/guide",
        files: [
          fakeFile("Screen Recording.mov", "video/quicktime", 12 * MB),
          fakeFile("shot.png", "image/png", 1000),
        ],
        config,
        existingPaths: new Set(["applications/docs/docs/guide/shot.png"]),
        onConfirm: () => undefined,
        onClose: () => undefined,
      }),
    )
    assert.match(html, /Upload 2 files to docs\/guide/)
    assert.match(html, /Screen-Recording\.mov/)
    assert.match(html, /Only MP4 and WebM videos play/)
    assert.match(
      html,
      /Videos only play on the site from a folder inside static/,
    )
    assert.match(html, /12\.0 MB is large for a video/)
    assert.match(html, /Replaces the existing/)
    assert.match(html, /ffmpeg -i/)
  })

  it("offers an upload button on folders while editing", () => {
    const render = (onUpload?: (directory: string, files: File[]) => void) =>
      renderToStaticMarkup(
        React.createElement(FileTree, {
          files: [
            {
              file: "docs/guide/setup.md",
              repoPath: "applications/docs/docs/guide/setup.md",
              blobId: "b",
              kind: "markdown",
            },
          ],
          selected: null,
          changed: new Set<string>(),
          deleted: new Set<string>(),
          newFiles: [],
          outline: { versions: [] },
          models: [],
          view: "files",
          onViewChange: () => undefined,
          onSelect: () => undefined,
          onNewFile: () => undefined,
          onUpload,
          showImages: true,
        }),
      )
    assert.match(
      render(() => undefined),
      /Upload files to docs\/guide/,
    )
    assert.doesNotMatch(render(), /Upload files to/)
  })
})
