import Link from "@docusaurus/Link"
import {
  useLatestVersion,
  useVersions,
} from "@docusaurus/plugin-content-docs/client"
import React, { type ReactNode } from "react"

export const DISCORD = "https://discord.gg/KhSvFqcrza"
export const GITLAB = "https://gitlab.com/storyteller-platform/storyteller"
export const OBTAINIUM_V3 = `https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/%7B%22id%22%3A%20%22dev.smoores.Storyteller%22%2C%20%22url%22%3A%20%22https%3A%2F%2Fgitlab.com%2Fstoryteller-platform%2Fstoryteller%22%2C%20%22author%22%3A%20%22Storyteller%20Team%22%2C%20%22name%22%3A%20%22Storyteller%22%2C%20%22preferredApkIndex%22%3A%200%2C%20%22additionalSettings%22%3A%20%22%7B%5C%22fallbackToOlderReleases%5C%22%3Atrue%2C%5C%22versionExtractionRegEx%5C%22%3A%5C%22clients-v(.*)%5C%22%2C%5C%22matchGroupToUse%5C%22%3A%5C%22%241%5C%22%2C%5C%22versionDetection%5C%22%3Afalse%2C%5C%22releaseDateAsVersion%5C%22%3Afalse%2C%5C%22useVersionCodeAsOSVersion%5C%22%3Afalse%2C%5C%22apkFilterRegEx%5C%22%3A%5C%22Android%20%5C%5C%5C%5C(APK%5C%5C%5C%5C)%5C%22%2C%5C%22invertAPKFilter%5C%22%3Afalse%2C%5C%22autoApkFilterByArch%5C%22%3Afalse%2C%5C%22minimumUpdateAgeDays%5C%22%3A%5C%22%5C%22%2C%5C%22exemptFromBackgroundUpdates%5C%22%3Afalse%2C%5C%22skipUpdateNotifications%5C%22%3Afalse%2C%5C%22refreshBeforeDownload%5C%22%3Afalse%2C%5C%22detectionDateAsReleaseDate%5C%22%3Afalse%2C%5C%22trackOnly%5C%22%3Afalse%2C%5C%22appName%5C%22%3A%5C%22%5C%22%2C%5C%22appAuthor%5C%22%3A%5C%22Storyteller%20Team%5C%22%2C%5C%22installerMode%5C%22%3A%5C%22%5C%22%2C%5C%22shizukuPretendToBeGooglePlay%5C%22%3Afalse%2C%5C%22allowInsecure%5C%22%3Afalse%2C%5C%22allowedSigningCertHashes%5C%22%3A%5C%22%5C%22%2C%5C%22about%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthStaleRelease%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthStaleVersion%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthFailedChecks%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthArchived%5C%22%3A%5C%22%5C%22%2C%5C%22updateHealthFilteredReleases%5C%22%3A%5C%22%5C%22%7D%22%7D`
export const TEXT_TO_SPEECH = `${GITLAB}/-/merge_requests/739`
export const TESTFLIGHT = "https://testflight.apple.com/join/8AVqCNrJ"
export const APP_STORE =
  "https://apps.apple.com/us/app/storyteller-reader/id6474467720"
export const PLAY_STORE =
  "https://play.google.com/store/apps/details?id=dev.smoores.Storyteller"
export const DEMO = "https://demo.storyteller.sh"
export const ELFHOSTED = "https://store.elfhosted.com/product/storyteller/"
export const PIKAPODS = "https://www.pikapods.com/apps/storyteller"
export const ZENITH = "https://zenith.hosting/host/storyteller"
export const DONATE = "https://opencollective.com/storyteller"
export const HOW_IT_WORKS =
  "https://smoores.dev/post/automating_immersive_reading/"

function useDocPath(ids: string[]) {
  const latest = useLatestVersion(undefined)
  const versions = [latest, ...useVersions(undefined)]
  const docs = ids.flatMap((id) =>
    versions.flatMap((version) => version.docs.filter((doc) => doc.id === id)),
  )

  if (docs.length === 0) {
    throw new Error(`The docs have no page called ${ids.join(" or ")}`)
  }

  return docs[0].path
}

export function DocLink({
  page,
  className,
  anchor,
  children,
}: {
  page: string | string[]
  className?: string
  anchor?: string
  children: ReactNode
}) {
  const path = useDocPath([page].flat())
  return (
    <Link to={`${path}${anchor ? `#${anchor}` : ""}`} className={className}>
      {children}
    </Link>
  )
}
