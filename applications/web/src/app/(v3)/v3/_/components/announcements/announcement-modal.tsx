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

import { useVersionBasePath } from "@v3/_/components/version-context"

import {
  type Announcement,
  USERNAMES_RENAMED_KEY,
  USERNAME_RENAMED_KEY,
  type UsernameRenameNotice,
} from "@/announcement-builtins"
import { useDismissAnnouncementMutation } from "@/store/api"

type AnnouncementKey = Parameters<
  ReturnType<typeof useTranslation<"Announcements">>["plain"]
>[0]

type AnnouncementMessage = { title: string } & Record<string, string>

const code = (chunks: ReactNode) => (
  <code className="bg-muted text-foreground rounded px-1 font-mono">
    {chunks}
  </code>
)

export function AnnouncementModal({ pending }: { pending: Announcement[] }) {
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

  function handleDismiss() {
    void dismissAnnouncement({ key: activeKey })
    setIndex((current) => current + 1)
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
