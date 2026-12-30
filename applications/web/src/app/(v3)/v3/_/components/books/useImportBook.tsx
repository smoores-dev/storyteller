"use client"

import { useState } from "react"

import { useCommon, useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@storyteller/web-ui/dialog"
import { Label } from "@storyteller/web-ui/label"
import { RadioGroup, RadioGroupItem } from "@storyteller/web-ui/radio-group"

import { basename } from "@v3/_/components/files/ServerFileBrowser"

import { type ImportedBook } from "@/app/api/v2/books/route"
import { type FailedFile } from "@/assets/library/scanner/scanReport"
import {
  EPUB2_IMPORT_STRATEGIES,
  type Epub2ImportStrategy,
} from "@/database/settingsTypes"
import { useCreateBookMutation } from "@/store/api"

type ImportRequest = Parameters<ReturnType<typeof useCreateBookMutation>[0]>[0]

type Epub2Question = {
  paths: string[]
  answer: (strategy: Epub2ImportStrategy | null) => void
}

export function useImportBook() {
  const [createBook, { isLoading }] = useCreateBookMutation()
  const [question, setQuestion] = useState<Epub2Question | null>(null)

  async function importBook(
    request: ImportRequest,
  ): Promise<ImportedBook | null> {
    const result = await createBook(request).unwrap()
    if (!("epub2Detected" in result)) {
      return result
    }

    const epub2Strategy = await new Promise<Epub2ImportStrategy | null>(
      (answer) => {
        setQuestion({ paths: result.paths, answer })
      },
    )
    setQuestion(null)

    return epub2Strategy && (await importBook({ ...request, epub2Strategy }))
  }

  return {
    importBook,
    isImporting: isLoading,
    epub2Dialog: question && <Epub2Dialog {...question} />,
  }
}

function Epub2Dialog({ paths, answer }: Epub2Question) {
  const t = useTranslation("ImportFromServerDialog")
  const c = useCommon()
  const [strategy, setStrategy] =
    useState<Epub2ImportStrategy>("backup-and-convert")

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          answer(null)
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("epub2Title")}</DialogTitle>
          <DialogDescription className="break-words">
            {t("epub2Description", {
              names: paths.map(basename).join(", "),
              count: paths.length,
            })}
          </DialogDescription>
        </DialogHeader>

        <RadioGroup value={strategy} onValueChange={setStrategy}>
          {EPUB2_IMPORT_STRATEGIES.filter((option) => option !== "skip").map(
            (option) => (
              <Label key={option}>
                <RadioGroupItem value={option} />
                {t(`epub2Strategy.${option}`)}
              </Label>
            ),
          )}
        </RadioGroup>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              answer(null)
            }}
          >
            {c("actions.cancel")}
          </Button>
          <Button
            onClick={() => {
              answer(strategy)
            }}
          >
            {c("actions.import")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ImportFailures({ failures }: { failures: FailedFile[] }) {
  return (
    <ul className="flex flex-col gap-1 text-xs">
      {failures.map(({ path, reason }) => (
        <li key={path} className="break-words">
          <span className="font-mono">{basename(path)}</span>: {reason}
        </li>
      ))}
    </ul>
  )
}
