"use client"

import { useMessages } from "next-intl"
import { useRouter } from "next/navigation"
import { type ReactNode, useState } from "react"

import { useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@storyteller/web-ui/dialog"

import { SettingsLink } from "@v3/_/components/settings-form/shared"
import { type SettingsSectionId } from "@v3/_/components/settings-form/tabs"
import { useVersionBasePath } from "@v3/_/components/version-context"

import {
  type Announcement,
  SECRET_KEY_CHANGED_KEY,
  USERNAMES_RENAMED_KEY,
  USERNAME_RENAMED_KEY,
  type UnreadableSecret,
  type UsernameRenameNotice,
  V3_ANNOUNCEMENT_URL,
  V3_RELEASED_KEY,
} from "@/announcement-builtins"
import { useDismissAnnouncementMutation } from "@/store/api"

type AnnouncementKey = Parameters<
  ReturnType<typeof useTranslation<"Announcements">>["plain"]
>[0]

type AnnouncementMessage = { title: string } & Record<string, string>

const SECRET_SECTIONS = {
  authProviders: "authentication",
  ctcServerApiKey: "alignment",
  hardcoverApiToken: "metadataProviders",
  smtpPassword: "email",
} as const satisfies Record<UnreadableSecret["setting"], SettingsSectionId>

const code = (chunks: ReactNode) => (
  <code className="bg-muted text-foreground rounded px-1 font-mono">
    {chunks}
  </code>
)

export function AnnouncementModal({
  pending,
  currentVersion,
}: {
  pending: Announcement[]
  currentVersion: string
}) {
  const [dismissAnnouncement] = useDismissAnnouncementMutation()
  const t = useTranslation("Announcements")
  const router = useRouter()
  const basePath = useVersionBasePath()
  const messages = useMessages() as unknown as {
    Announcements?: Record<string, AnnouncementMessage>
  }

  const [index, setIndex] = useState(0)
  const announcement = pending[index]

  if (!announcement) return null

  const activeKey = announcement.key
  const content = messages.Announcements?.[activeKey]
  if (!content) return null

  const paragraphs = Object.keys(content)
    .filter((key) => /^p\d+$/.test(key))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
    .map((key) => t.plain(`${activeKey}.${key}` as AnnouncementKey))

  function showNext() {
    setIndex((current) => current + 1)
  }

  function handleDismiss() {
    void dismissAnnouncement({ key: activeKey })
    showNext()
  }

  function dismissAndGo(href: string) {
    handleDismiss()
    router.push(`${basePath}${href}`)
  }

  const renames = announcement.renames ?? []
  const ownRename = activeKey === USERNAME_RENAMED_KEY ? renames[0] : undefined

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) handleDismiss()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={
          activeKey === USERNAMES_RENAMED_KEY ? "sm:max-w-2xl" : "sm:max-w-md"
        }
      >
        <DialogHeader>
          <DialogTitle>
            {t.plain(`${activeKey}.title` as AnnouncementKey)}
          </DialogTitle>
        </DialogHeader>
        <div className="text-muted-foreground flex flex-col gap-2 text-xs/relaxed">
          {paragraphs.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
          {activeKey === V3_RELEASED_KEY && (
            <div className="flex flex-col gap-2 [&_code]:whitespace-nowrap">
              <p>
                {t.rich("v3-released.lastBeta", {
                  version: currentVersion,
                  code,
                })}
              </p>
              <ul className="flex list-disc flex-col gap-1 pl-4">
                <li>{t.rich("v3-released.latest", { code })}</li>
                <li>{t.rich("v3-released.nightly", { code })}</li>
              </ul>
              <p>{t.rich("v3-released.gpu", { code })}</p>
            </div>
          )}
          {activeKey === SECRET_KEY_CHANGED_KEY && (
            <>
              <ul className="flex flex-col items-start gap-1">
                {announcement.unreadableSecrets?.map((secret, i) => (
                  <li key={i}>
                    <SettingsLink
                      section={SECRET_SECTIONS[secret.setting]}
                      onClick={showNext}
                    >
                      {secret.setting === "authProviders"
                        ? t("secret-key-changed.authProviders", {
                            provider: secret.provider,
                          })
                        : t(`secret-key-changed.${secret.setting}`)}
                    </SettingsLink>
                  </li>
                ))}
              </ul>
              <p>{t.rich("secret-key-changed.putBack", { code })}</p>
            </>
          )}
          {ownRename && (
            <p>
              {t.rich("username-renamed.renamedTo", {
                oldUsername: ownRename.oldUsername,
                newUsername: ownRename.newUsername,
                code,
              })}
            </p>
          )}
        </div>
        {activeKey === USERNAMES_RENAMED_KEY && (
          <RenamedUsersTable renames={renames} />
        )}
        <DialogFooter>
          {activeKey === V3_RELEASED_KEY && (
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <a
                  href={V3_ANNOUNCEMENT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              {t("v3-released.readPost")}
            </Button>
          )}
          {activeKey === USERNAMES_RENAMED_KEY && (
            <Button
              variant="outline"
              onClick={() => {
                dismissAndGo("/settings?tab=users")
              }}
            >
              {t("usernames-renamed.manageUsers")}
            </Button>
          )}
          {ownRename && (
            <Button
              variant="outline"
              onClick={() => {
                dismissAndGo("/preferences?tab=profile")
              }}
            >
              {t("username-renamed.changeUsername")}
            </Button>
          )}
          <Button onClick={handleDismiss}>{t("dismiss")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RenamedUsersTable({ renames }: { renames: UsernameRenameNotice[] }) {
  const t = useTranslation("Announcements.usernames-renamed")

  return (
    <div className="max-h-72 overflow-y-auto rounded-md border">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted text-muted-foreground sticky top-0">
          <tr>
            <th className="px-3 py-2 font-medium">{t("user")}</th>
            <th className="px-3 py-2 font-medium">{t("oldUsername")}</th>
            <th className="px-3 py-2 font-medium">{t("newUsername")}</th>
          </tr>
        </thead>
        <tbody>
          {renames.map((rename) => (
            <tr key={rename.userId} className="border-t">
              <td className="px-3 py-2 break-all">{rename.email}</td>
              <td className="px-3 py-2 font-mono break-all">
                {rename.oldUsername}
              </td>
              <td className="px-3 py-2 font-mono break-all">
                {rename.newUsername}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
