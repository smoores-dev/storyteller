"use client"

import { useLocale } from "next-intl"
import { useRouter } from "next/navigation"

import { type LocaleCode, locales, useTranslation } from "@storyteller/intl"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@storyteller/web-ui/dropdown-menu"

import { changeLocaleAction } from "@v3/_/actions/changeLocaleAction"

import { cn } from "@/cn"

export const LocaleChanger = ({ nested = false }: { nested?: boolean }) => {
  const t = useTranslation("AppSidebar")
  const currentLocale = useLocale()

  const Menu = nested ? DropdownMenuSub : DropdownMenu
  const Trigger = nested ? DropdownMenuSubTrigger : DropdownMenuTrigger
  const Content = nested ? DropdownMenuSubContent : DropdownMenuContent
  const router = useRouter()

  const currentLocaleObject = Object.values(locales).find(
    (locale) => locale.value === currentLocale,
  )

  return (
    <Menu>
      <Trigger>
        <span className="text-xs">{currentLocaleObject?.flag}</span>
        <span className="text-xs">{t(`localeChanger.${currentLocale}`)}</span>
      </Trigger>

      <Content>
        {Object.entries(locales).map(([key, locale]) => {
          const keyLocale = key as LocaleCode
          return (
            <DropdownMenuItem
              key={keyLocale}
              onClick={async () => {
                await changeLocaleAction(keyLocale)
                router.refresh()
              }}
              className={cn(
                "flex items-center gap-2",
                currentLocale === key && "bg-accent text-accent-foreground",
              )}
            >
              <span className="text-xs">{locale.flag}</span>
              {t(`localeChanger.${keyLocale}`)}
            </DropdownMenuItem>
          )
        })}
      </Content>
    </Menu>
  )
}
