import Link from "@docusaurus/Link"
import useIsomorphicLayoutEffect from "@docusaurus/useIsomorphicLayoutEffect"
import React, { useRef } from "react"

import { Blog, PinnedPost } from "./Blog"
import { Logo } from "./Logo"
import { PlayerBar } from "./PlayerBar"
import { Stage } from "./Stage"
import { Steps } from "./Steps"
import { motion, useMotion } from "./demo/motion"
import { flyLogo } from "./flyingLogo"
import { DEMO, DISCORD, DONATE, DocLink, GITLAB } from "./links"
import { useDemo } from "./useDemo"

import "./colors.css"
import "./Landing.css"
import "./Logo.css"
import "./Navbar.css"

function Footer({ moving }: { moving: boolean }) {
  return (
    <footer>
      <nav aria-label="Footer">
        <DocLink page="welcome">Docs</DocLink>
        <Link to="/blog">Blog</Link>
        <Link to={GITLAB}>GitLab</Link>
        <Link to={DONATE}>Donate</Link>
      </nav>
      <button
        className="motion-switch"
        type="button"
        role="switch"
        aria-checked={moving}
        onClick={() => motion.choose(!moving)}
      >
        Motion
        <i />
      </button>
      {/*<p>
        The books are A Scandal in Bohemia by Arthur Conan Doyle,{" "}
        <Link to="https://librivox.org/the-adventures-of-sherlock-holmes-version-4-by-sir-arthur-conan-doyle/">
          read by David Clarke
        </Link>
        , <span lang="ja">こころ</span> by Natsume Sōseki,{" "}
        <Link to="https://librivox.org/kokoro-by-soseki-natsume/">
          read by ekzemplaro
        </Link>
        , and <span lang="zh-Hant">朝花夕拾</span> by Lu Xun,{" "}
        <Link to="https://librivox.org/chao-hua-si-she-by-lu-xun/">
          read by Jing Li
        </Link>
        . The recordings are from LibriVox. Everything is in the public domain.
      </p>*/}
    </footer>
  )
}

export function Landing() {
  const root = useRef<HTMLDivElement>(null)
  const { demo, state } = useDemo(root)
  const moving = useMotion()

  useIsomorphicLayoutEffect(() => {
    const controller = new AbortController()
    if (root.current) {
      flyLogo(root.current, controller.signal)
    }

    return () => controller.abort()
  }, [])

  return (
    <div
      ref={root}
      className="landing"
      data-book={state.book.id}
      data-motion={moving ? "on" : "off"}
      data-ready={demo ? true : undefined}
    >
      <PlayerBar demo={demo} state={state} />
      <div className="logo flying" aria-hidden="true">
        <Logo />
      </div>
      <main>
        <div className="air" aria-hidden="true" />
        <div className="story">
          <section className="intro" data-scene="open" aria-label="Storyteller">
            <div className="words">
              <h1 className="logo">
                <Logo />
              </h1>
              <p className="lead">
                A friendly, self-hosted home for your books. Align your ebooks
                to their audiobooks, and read your books the way that works for
                you!
              </p>
              <p className="actions">
                <DocLink
                  className="pill main"
                  page={["install", "self-hosting"]}
                >
                  Set it up
                </DocLink>
                <Link className="pill" to={DEMO}>
                  Try the demo
                </Link>
              </p>
              <p className="fine-print">Always free and open source</p>
              <PinnedPost />
            </div>
          </section>
          <Stage demo={demo} state={state} />
          <Steps demo={demo} state={state} />
        </div>
        <Blog />
        <section className="discord" id="discord">
          <img
            src="/landing/fire-large.webp"
            alt=""
            width={420}
            height={467}
            loading="lazy"
          />
          <h2>
            Come join us on <Link to={DISCORD}>Discord</Link>!
          </h2>
          <p>
            For questions, feedback, or just hanging out (we&apos;re quite
            nice!)
          </p>
          <p className="actions">
            <Link className="pill main" to={DISCORD}>
              Join the Discord
            </Link>
          </p>
        </section>
      </main>
      <Footer moving={moving} />
    </div>
  )
}
