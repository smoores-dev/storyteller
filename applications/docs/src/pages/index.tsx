import { HtmlClassNameProvider, PageMetadata } from "@docusaurus/theme-common"
import { Landing } from "@site/src/landing/Landing"
import Layout from "@theme/Layout"
import React from "react"

export default function Home(): JSX.Element {
  return (
    <HtmlClassNameProvider className="docs-v3">
      <Layout
        noFooter
        description="A nice, self-hosted place for your books. Sync your ebooks and audiobooks to read your books in the way that works for you."
      >
        <PageMetadata image="/landing/card.jpg" />
        <Landing />
      </Layout>
    </HtmlClassNameProvider>
  )
}
