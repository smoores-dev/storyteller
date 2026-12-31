import type { BlogContent } from "@docusaurus/plugin-content-blog"
import type { Plugin } from "@docusaurus/types"

interface Post {
  title: string
  permalink: string
  date: string
}

export interface LatestPosts {
  latest: Post[]
  pinned: Post | null
}

const COUNT = 3

export default function latestPosts(): Plugin {
  return {
    name: "latest-posts",
    async allContentLoaded({ allContent, actions }) {
      const { blogPosts } = allContent["docusaurus-plugin-content-blog"]
        .default as BlogContent
      const posts = blogPosts
        .filter(({ metadata }) => !metadata.unlisted)
        .map(({ metadata: { title, permalink, date, frontMatter } }) => ({
          title,
          permalink,
          date: date.toISOString(),
          pinned: "pinned" in frontMatter && frontMatter.pinned === true,
        }))

      const data: LatestPosts = {
        latest: posts.slice(0, COUNT),
        pinned: posts.find(({ pinned }) => pinned) ?? null,
      }
      actions.setGlobalData(data)
    },
  }
}
