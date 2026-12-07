"use client"

import { useState } from "react"

import { useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@storyteller/web-ui/dialog"
import * as icon from "@storyteller/web-ui/icons"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@storyteller/web-ui/tabs"

import { useGuidedNavigation } from "./queries.ts"

const FRAME =
  "max-h-[60vh] overflow-auto rounded-md border p-3 font-mono text-xs break-words whitespace-pre-wrap"

export function ChapterSourceDialog({
  href,
  xhtml,
  open,
  onOpenChange,
}: {
  href: string
  xhtml: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslation("AlignmentReport")
  const [source, setSource] = useState<"xhtml" | "overlay">("xhtml")
  const [copied, setCopied] = useState(false)
  const overlay = useGuidedNavigation(open ? href : null)
  const overlayText =
    overlay.data?.source ??
    (overlay.data ? JSON.stringify(overlay.data.document, null, 2) : undefined)
  const shown = source === "xhtml" ? xhtml : overlayText

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("detail.sourceTitle")}</DialogTitle>
          <DialogDescription>{t("detail.sourceDescription")}</DialogDescription>
        </DialogHeader>

        <Tabs
          value={source}
          onValueChange={(value) => {
            setSource(value === "overlay" ? "overlay" : "xhtml")
          }}
        >
          <TabsList>
            <TabsTrigger value="xhtml">{t("detail.xhtml")}</TabsTrigger>
            <TabsTrigger value="overlay">
              {t("detail.mediaOverlay")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="xhtml">
            <pre className={FRAME}>{xhtml}</pre>
          </TabsContent>
          <TabsContent value="overlay">
            {overlay.isFetching ? (
              <p className="text-muted-foreground py-8 text-center text-sm">
                {t("detail.readingSource")}
              </p>
            ) : overlay.isError ? (
              <p className="text-destructive py-8 text-center text-sm">
                {t("detail.overlayUnavailable")}
              </p>
            ) : overlayText === undefined ? (
              <p className="text-muted-foreground py-8 text-center text-sm">
                {t("detail.noOverlay")}
              </p>
            ) : (
              <pre className={FRAME}>{overlayText}</pre>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          {!!shown && (
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(shown).then(() => {
                  setCopied(true)
                  setTimeout(() => {
                    setCopied(false)
                  }, 1500)
                })
              }}
            >
              {copied ? (
                <icon.Check className="size-3.5" />
              ) : (
                <icon.Copy className="size-3.5" />
              )}
              {t("detail.copy")}
            </Button>
          )}

          <Button
            onClick={() => {
              onOpenChange(false)
            }}
          >
            {t("detail.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
