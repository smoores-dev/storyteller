import Link from "@docusaurus/Link"
import { usePluginData } from "@docusaurus/useGlobalData"
import React from "react"

import type { LatestPosts } from "../../plugins/latest-posts"

import "./Blog.css"

const DATE = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
})

const usePosts = () =>
  usePluginData("latest-posts", undefined, { failfast: true }) as LatestPosts

export function PinnedPost() {
  const { pinned } = usePosts()

  return (
    pinned && (
      <p className="fine-print">
        New on the blog: <Link to={pinned.permalink}>{pinned.title}</Link>
      </p>
    )
  )
}

export function Blog() {
  const { latest } = usePosts()

  return (
    <section className="blog" id="blog">
      <h2>From the blog</h2>
      <ul>
        {latest.map(({ title, permalink, date }) => (
          <li key={permalink}>
            <span>
              <Link to={permalink}>{title}</Link>
            </span>
            <time dateTime={date}>{DATE.format(new Date(date))}</time>
          </li>
        ))}
      </ul>
      <p>
        <Link to="/blog">All posts</Link>
      </p>
    </section>
  )
}
