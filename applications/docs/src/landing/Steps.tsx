import Link from "@docusaurus/Link"
import clsx from "clsx"
import React, { type ReactNode } from "react"

import { Choices } from "./Choices"
import { Icon, type IconName } from "./Icon"
import { DockerHint } from "./Setup"
import { type Demo, type DemoState, isTouring } from "./demo/demo"
import type { SceneId } from "./demo/scenes"
import {
  APP_STORE,
  DocLink,
  ELFHOSTED,
  HOW_IT_WORKS,
  OBTAINIUM_V3,
  PIKAPODS,
  PLAY_STORE,
  TESTFLIGHT,
  TEXT_TO_SPEECH,
  ZENITH,
} from "./links"
import { usePageVisible } from "./usePage"

const HOSTS = [
  { name: "PikaPods", logo: "pikapods", to: PIKAPODS },
  { name: "ElfHosted", logo: "elfhosted", to: ELFHOSTED },
  { name: "Zenith", logo: "zenith", to: ZENITH },
]

function Step({
  scene,
  id,
  size,
  children,
}: {
  scene: SceneId
  id?: string
  size?: "tall" | "short" | "last"
  children: ReactNode
}) {
  return (
    <section className={clsx("step", size)} data-scene={scene}>
      <div className="words" id={id}>
        {children}
      </div>
    </section>
  )
}

const Runs = ({ on, icon }: { on: string; icon: IconName }) => (
  <li>
    <Icon name={icon} />
    {on}
  </li>
)

export function Steps({
  demo,
  state,
}: {
  demo: Demo | null
  state: DemoState
}) {
  const visible = usePageVisible()
  const { scene, resting, way, place, playing } = state
  const phoneTour = isTouring(state, "phone")
  const placesTour = isTouring(state, "places")
  const arrivedAt = visible && resting ? scene : null

  return (
    <div className="steps">
      <Step scene="sync" id="sync" size="tall">
        <h2>What if an ebook and an audiobook had a baby?</h2>
        <p>
          Storyteller analyzes your audiobook and aligns it with an ebook. That
          allows you to switch back and forth between the two without losing
          your place, or read both at the same time!
        </p>
        <p className="actions">
          <button
            type="button"
            className="pill small"
            onClick={() => demo?.hearSync()}
          >
            <Icon name={playing ? "pause" : "play"} />
            {playing ? "Pause" : "Hear it"}
          </button>
          <button
            type="button"
            className="pill small"
            onClick={() => demo?.replaySync()}
          >
            <Icon name="replay" />
            Replay
          </button>
        </p>
        <div className="asides">
          <p>
            It’s pretty fast, too! An 11 hour audiobook takes ~2 minutes with a
            GPU or a modern Apple device, or ~30 minutes on a CPU. If you’re
            interested in how it works, see{" "}
            <Link to={HOW_IT_WORKS}>our technical breakdown</Link>.
          </p>
          <p>
            (Currently you do need both the ebook and audiobook, but{" "}
            <Link to={TEXT_TO_SPEECH}>text to speech</Link> support is coming
            very soon!)
          </p>
          {/*<p>
            The syncing also works on its own, from the{" "}
            <Link to="/libraries/estie">command line</Link>.
          </p>*/}
        </div>
      </Step>

      <Step scene="phone" id="ways" size="tall">
        <h2>Read however you like, jump between formats</h2>
        <p>
          With our official Android and iOS apps, CarPlay and Android Auto
          included.
        </p>
        <Choices
          label="Ways to read"
          chosen={way}
          touring={phoneTour}
          running={phoneTour && arrivedAt === "phone"}
          onChoose={(id) => demo?.chooseWay(id)}
          onNext={demo?.showNextWay}
          onHalfway={way === "read" ? demo?.turnPhonePage : undefined}
          choices={[
            {
              id: "read",
              name: "Read",
              stay: 4400,
              text: "Just good-old ebook reading",
            },
            {
              id: "listen",
              name: "Listen",
              stay: 4800,
              text: "Put that phone away and do some chores!",
            },
            {
              id: "both",
              name: "Immersive reading",
              stay: 5200,
              text: "Listen to the audiobook while you read the ebook. If you haven’t tried it, you might like it more than you’d think!",
            },
          ]}
        />
      </Step>

      <Step scene="places" id="places" size="tall">
        <h2>Available on (almost) any platform</h2>
        <Choices
          label="Where to read"
          chosen={place}
          touring={placesTour}
          running={placesTour && arrivedAt === "places"}
          onChoose={(id) => demo?.choosePlace(id)}
          onNext={demo?.showNextPlace}
          choices={[
            {
              id: "ereader",
              name: "E-reader",
              stay: 5000,
              text: (
                <>
                  Works out of the Bo(o)x on Android{" "}
                  <span className="unbroken">e-ink</span> tablets, and also on{" "}
                  <DocLink page="koreader">KOReader</DocLink> through a plugin!
                </>
              ),
            },
            {
              id: "watch",
              name: "Apple Watch",
              stay: 5400,
              text: "For a run without your phone, or when you’re stuck in a meeting but really need to make sure those enemies do end up as lovers.",
            },
            {
              id: "tv",
              name: "Apple TV",
              stay: 5400,
              text: "Babe wake up, book is on",
            },
            {
              id: "browser",
              name: "Browser",
              stay: 5400,
              text: "If you don't have a bunch of tech paraphernalia lying around",
            },
          ]}
        />
      </Step>

      <Step scene="library" id="library">
        <h2>Gaze upon your works</h2>
        <p>
          Create collections for your patrons, organize your personal books into
          dynamic shelves, and just admire all your nice books!
        </p>
      </Step>
      <Step scene="covers" size="short">
        <p>
          Make sure you have the best looking covers and correct metadata for
          all your books.
        </p>
      </Step>
      <Step scene="shelf" size="short">
        <p>Set up dynamic shelves with very, very customizable filters.</p>
      </Step>
      <Step scene="report" size="short">
        <p>
          Detect and fix problems in your automatic alignment with the built-in
          alignment report.
        </p>
      </Step>
      <Step scene="invite" size="short">
        <p>Invite friends and family!</p>
        <div className="asides">
          <p>
            Manage who can see what books with{" "}
            <DocLink page="collections">collections</DocLink>, and who can do
            what on your server with{" "}
            <DocLink page="sharing" anchor="user-permissions">
              permissions
            </DocLink>
            .
          </p>
          <p>
            And more! <DocLink page="opds">OPDS</DocLink> v1 and v2 support,
            Kindle Email-to-Kindle
          </p>
        </div>
      </Step>

      <Step scene="apps" id="apps">
        <h2>Try our fancy smancy new apps!</h2>
        <p>
          Our beta v3 apps are now live! Native iPhone, iPad, Android, Mac,
          Apple Watch and Apple TV apps!
        </p>
        <p>
          <strong>Already using our app?</strong> Installing the beta now erases
          your existing notes and highlights. If you want to keep them, stay on
          the current app until we have a way to bring them along.
        </p>
        <div className="downloads">
          <div>
            <Link className="pill main" to={TESTFLIGHT}>
              <Icon name="apple" />
              Get it on TestFlight
            </Link>
            <ul aria-label="What you get on TestFlight">
              <Runs on="iPhone" icon="phone" />
              <Runs on="iPad" icon="tablet" />
              <Runs on="Mac" icon="laptop" />
              <Runs on="Apple Watch" icon="watch" />
              <Runs on="Apple TV" icon="tv" />
            </ul>
          </div>
          <div>
            <Link className="pill main" to={OBTAINIUM_V3}>
              <Icon name="android" />
              Get it on Obtainium
            </Link>
            <ul aria-label="What the Android app runs on">
              <Runs on="Phones" icon="phone" />
              <Runs on="Tablets" icon="tablet" />
              <Runs on="E-ink tablets" icon="ereader" />
            </ul>
          </div>
        </div>
        <div className="asides">
          <p>Or try the current stable apps for Android and iOS.</p>
          <p className="actions">
            <Link className="pill small" to={PLAY_STORE}>
              <Icon name="googlePlay" />
              Google Play
            </Link>
            <Link className="pill small" to={APP_STORE}>
              <Icon name="appStore" />
              App Store
            </Link>
          </p>
        </div>
      </Step>

      <Step scene="setup" id="setup" size="last">
        <h2>Quick setup</h2>
        <p>
          Ideally done on a server or a computer you feel like you can keep
          turned on most of the time! Reading books will still work without
          running the server, but you won&apos;t be able to sync positions
          between devices or download new books otherwise
        </p>
        <DockerHint className="on-phones" />
        <p className="actions">
          <DocLink className="pill main" page={["install", "self-hosting"]}>
            Setup guide
          </DocLink>
        </p>
        <div className="asides">
          <p>
            YAML doesn’t spark joy, and you want to just start reading? If you
            get your own Storyteller server set up for you at{" "}
            <Link to={ELFHOSTED}>ElfHosted</Link>,{" "}
            <Link to={PIKAPODS}>PikaPods</Link>, and{" "}
            <Link to={ZENITH}>Zenith</Link> we get a small commission,
            isn&apos;t that nice? We also have a desktop app coming soon that
            won&apos;t need Docker!
          </p>
          <p className="actions">
            {HOSTS.map(({ name, logo, to }) => (
              <Link key={name} className="pill small" to={to}>
                <img
                  src={`/landing/hosts/${logo}.webp`}
                  alt=""
                  width={24}
                  height={20}
                  loading="lazy"
                />
                {name}
              </Link>
            ))}
          </p>
        </div>
      </Step>
    </div>
  )
}
