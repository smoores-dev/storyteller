"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { type Locale } from "next-intl"
import { usePathname } from "next/navigation"
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs"
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react"
import { type FieldErrors, useForm, useFormState } from "react-hook-form"
import { toast } from "sonner"
import { type z } from "zod"

import { useCommon, useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"
import {
  NavSidebar,
  NavSidebarBody,
  NavSidebarEmpty,
  NavSidebarGroup,
  NavSidebarHeader,
  NavSidebarList,
  NavSidebarSearch,
  NAV_SIDEBAR_WIDTH,
  type NavSidebarTab,
} from "@storyteller/web-ui/nav-sidebar"
import {
  PageContent,
  PageHeader,
  PageLayout,
  PageMain,
  PageSidebar,
} from "@storyteller/web-ui/page-layout"
import { Spinner } from "@storyteller/web-ui/spinner"
import { useIsMobile } from "@storyteller/web-ui/use-mobile"

import { changeLocaleAction } from "@v3/_/actions/changeLocaleAction"
import { SiteHeader } from "@v3/_/components/site-header"
import { V3Link } from "@v3/_/components/v3-link"
import { DocumentTitle } from "@v3/_/hooks/use-document-title"
import { applyServerErrors } from "@v3/_/lib/form-errors"

import { type User } from "@/apiModels"
import { type ApiTokenSummary } from "@/database/apiTokens"
import {
  type PreferenceDefaults,
  type UserPreferencesForm,
  UserPreferencesFormSchema,
  formUserPreferences,
} from "@/database/userPreferencesTypes"
import { usePermission } from "@/hooks/usePermission"
import * as icon from "@/icons"
import { useUpdateUserSettingsMutation } from "@/store/api"

import { AppearanceTab } from "./appearance-tab"
import { BooksTab } from "./books-tab"
import { DevicesTab } from "./devices-tab"
import { GeneralTab } from "./general-tab"
import { LibraryDefaultsProvider } from "./library-defaults"
import { ProfileTab } from "./profile-tab"
import { type IsMatch, SearchContext } from "./shared"
import {
  FORM_TABS,
  PREFERENCE_SECTIONS,
  PREFERENCE_TABS,
  type SectionKeywords,
  type Tab,
  accountTabs,
  personalizationTabs,
} from "./tabs"

type SidebarTabDef = NavSidebarTab<Tab>

function formatFieldErrors(errors: Record<string, unknown>): string[] {
  const messages: string[] = []

  for (const [field, error] of Object.entries(errors)) {
    if (!error || typeof error !== "object") {
      continue
    }

    if ("message" in error && typeof error.message === "string") {
      messages.push(`${field}: ${error.message}`)
      continue
    }

    if (Array.isArray(error)) {
      messages.push(...formatArrayFieldErrors(error))
    }
  }

  return messages
}

function formatArrayFieldErrors(items: unknown[]): string[] {
  return items.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return []
    }

    return formatFieldErrors(item as Record<string, unknown>)
  })
}

export function PreferencesForm({
  user,
  preferences,
  sectionKeywords,
  linkedAccounts,
  apiTokens,
  providers,
  disablePasswordLogin,
  preferenceDefaults,
  preferenceDefaultsLocked,
  kindleSender,
}: {
  user: User
  preferences: UserPreferencesForm
  sectionKeywords: SectionKeywords
  linkedAccounts: Array<{ provider: string; providerAccountId: string }>
  apiTokens: ApiTokenSummary[]
  providers: Array<{ id: string; name: string }>
  disablePasswordLogin: boolean
  preferenceDefaults: PreferenceDefaults
  preferenceDefaultsLocked: boolean
  kindleSender: string | null
}) {
  const t = useTranslation("PreferencesPage")
  const c = useCommon()
  const canUpdateSettings = usePermission("settingsUpdate")
  const isMobile = useIsMobile()

  const form = useForm({
    resolver: zodResolver(UserPreferencesFormSchema),
    defaultValues: preferences,
  })
  const { dirtyFields, isDirty } = useFormState({ control: form.control })

  const [updateSettings, { isLoading: isSaving }] =
    useUpdateUserSettingsMutation()

  const onSubmit = async (data: z.output<typeof UserPreferencesFormSchema>) => {
    const changed = Object.keys(dirtyFields) as (keyof UserPreferencesForm)[]
    const payload = Object.fromEntries(
      changed.map((key) => [key, data[key]]),
    ) as Partial<UserPreferencesForm>

    try {
      const saved = await updateSettings(payload).unwrap()

      if (changed.includes("locale") && data.locale) {
        await changeLocaleAction(data.locale as Locale)
      }

      form.reset(formUserPreferences(saved))
      toast.success(t("savedSuccessfully"))
    } catch (error) {
      toast.error(applyServerErrors(form, error, t("failedToSave")))
    }
  }

  const onInvalid = (
    errors: FieldErrors<z.output<typeof UserPreferencesFormSchema>>,
  ) => {
    toast.error(t("failedToSave"), {
      description: formatFieldErrors(errors).join("\n"),
    })
  }

  const allTabs = useMemo<SidebarTabDef[]>(
    () => [
      { value: "profile", label: t("tabs.profile.title"), icon: icon.User },
      {
        value: "devices",
        label: t("tabs.devices.title"),
        icon: icon.DeviceTablet,
      },
      {
        value: "general",
        label: t("tabs.general.title"),
        icon: icon.Settings2,
      },
      {
        value: "appearance",
        label: t("tabs.appearance.title"),
        icon: icon.Palette,
      },
      { value: "books", label: t("tabs.books.title"), icon: icon.BookAlt },
    ],
    [t],
  )

  const [activeTabRaw, setActiveTab] = useQueryState(
    "tab",
    parseAsStringLiteral(PREFERENCE_TABS),
  )

  const activeTab: Tab | null = isMobile
    ? activeTabRaw
    : (activeTabRaw ?? "profile")
  const showMobileSidebar = isMobile && !activeTab

  const setActiveTabEvent = useCallback(
    (tab: Tab) => {
      void setActiveTab(tab)
    },
    [setActiveTab],
  )

  const [targetSection, setTargetSection] = useQueryState(
    "section",
    parseAsString.withOptions({ history: "replace" }),
  )
  const clearTargetSectionEvent = useEffectEvent(() => {
    void setTargetSection(null)
  })

  useEffect(() => {
    if (!targetSection) {
      return
    }

    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(`preferences-${targetSection}`)
      if (!element) {
        return
      }

      element.scrollIntoView({ block: "start" })
      clearTargetSectionEvent()
    })
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [targetSection, activeTabRaw])

  const [searchQuery, setSearchQuery] = useState("")

  const matchingSections = useMemo(() => {
    const query = searchQuery.toLowerCase()
    if (!query) {
      return null
    }

    return new Set<string>(
      PREFERENCE_SECTIONS.filter((section) =>
        sectionKeywords[section.id]?.some((keyword) =>
          keyword.toLowerCase().includes(query),
        ),
      ).map((section) => section.id),
    )
  }, [searchQuery, sectionKeywords])

  const matchingTabs = useMemo(() => {
    if (!matchingSections) {
      return null
    }

    const query = searchQuery.toLowerCase()
    const sectionTabs = new Set<Tab>(
      PREFERENCE_SECTIONS.filter((section) =>
        matchingSections.has(section.id),
      ).map((section) => section.tab),
    )
    return new Set<Tab>(
      allTabs
        .filter(
          (tab) =>
            sectionTabs.has(tab.value) ||
            tab.label.toLowerCase().includes(query),
        )
        .map((tab) => tab.value),
    )
  }, [matchingSections, allTabs, searchQuery])

  const isMatch: IsMatch = (section) =>
    !matchingSections || matchingSections.has(section)

  const prefActiveTab = useRef<Tab | null>(activeTab)
  prefActiveTab.current = activeTab

  useEffect(() => {
    if (!matchingTabs) {
      return
    }

    const firstMatch = Array.from(matchingTabs)[0]

    if (
      firstMatch &&
      (!prefActiveTab.current || !matchingTabs.has(prefActiveTab.current))
    ) {
      void setActiveTab(firstMatch)
    }
  }, [matchingTabs, setActiveTab])

  const filteredTabs = matchingTabs
    ? allTabs.filter((tab) => matchingTabs.has(tab.value))
    : allTabs

  const activeTabDef = allTabs.find((t) => t.value === activeTab)
  const isFormTab = !!activeTab && FORM_TABS.includes(activeTab)

  const tabContent = (
    <LibraryDefaultsProvider
      form={form}
      canManage={canUpdateSettings ?? false}
      locked={preferenceDefaultsLocked}
      defaults={preferenceDefaults}
    >
      <DocumentTitle parts={[activeTabDef?.label, t("title")]} />
      {activeTab === "profile" && (
        <ProfileTab
          user={user}
          linkedAccounts={linkedAccounts}
          providers={providers}
          disablePasswordLogin={disablePasswordLogin}
        />
      )}
      {activeTab === "devices" && (
        <DevicesTab
          form={form}
          kindleSender={kindleSender}
          apiTokens={apiTokens}
        />
      )}
      {activeTab === "general" && <GeneralTab form={form} />}
      {activeTab === "appearance" && <AppearanceTab form={form} />}
      {activeTab === "books" && <BooksTab form={form} />}
    </LibraryDefaultsProvider>
  )

  const headerActions = (
    <div className="flex items-center gap-3">
      {isFormTab && (
        <Button
          type="submit"
          form="preferences-form"
          disabled={isSaving || !isDirty}
          size="sm"
        >
          {isSaving && <Spinner />}
          {isSaving ? c("states.saving") : c("actions.save")}
        </Button>
      )}
    </div>
  )

  const sidebarContent = (
    <PreferencesSidebar
      tabs={filteredTabs}
      activeTab={activeTab}
      onTabChange={setActiveTabEvent}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      canUpdateSettings={canUpdateSettings ?? false}
    />
  )

  const contentArea = (
    <SearchContext.Provider value={{ query: searchQuery, isMatch }}>
      {isFormTab ? (
        <form
          id="preferences-form"
          onSubmit={form.handleSubmit(onSubmit, onInvalid)}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <PageContent className="p-4">{tabContent}</PageContent>
        </form>
      ) : (
        <PageContent className="p-4">{tabContent}</PageContent>
      )}
    </SearchContext.Provider>
  )

  if (isMobile) {
    if (showMobileSidebar) {
      return (
        <div className="flex h-screen flex-col overflow-hidden">
          <PageHeader>
            <SiteHeader
              breadcrumbs={[
                { label: t("title") },
                ...(activeTabDef ? [{ label: activeTabDef.label }] : []),
              ]}
              actions={
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void setActiveTab(null)}
                  >
                    <icon.ArrowLeft className="mr-1 h-4 w-4" />
                    {c("actions.back")}
                  </Button>

                  {isFormTab && (
                    <Button
                      type="submit"
                      form="preferences-form"
                      disabled={isSaving || !isDirty}
                      size="sm"
                    >
                      {isSaving && <Spinner />}
                      {isSaving ? c("states.saving") : c("actions.save")}
                    </Button>
                  )}
                </div>
              }
            />
          </PageHeader>

          {contentArea}
        </div>
      )
    }

    return (
      <div className="flex h-screen flex-col">
        <PageHeader>
          <SiteHeader breadcrumbs={[{ label: t("title") }]} />
        </PageHeader>

        <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
      </div>
    )
  }

  return (
    <PageLayout>
      <PageSidebar width={NAV_SIDEBAR_WIDTH}>{sidebarContent}</PageSidebar>

      <PageMain>
        <PageHeader>
          <SiteHeader
            breadcrumbs={[
              {
                render: (
                  <h1 className="font-heading text-foreground truncate text-lg font-medium">
                    {activeTabDef?.label ?? t("title")}
                  </h1>
                ),
              },
            ]}
            actions={headerActions}
          />
        </PageHeader>

        {contentArea}
      </PageMain>
    </PageLayout>
  )
}

function PreferencesSidebar({
  tabs,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  canUpdateSettings,
}: {
  tabs: SidebarTabDef[]
  activeTab: Tab | null
  onTabChange: (tab: Tab) => void
  searchQuery: string
  onSearchChange: (query: string) => void
  canUpdateSettings: boolean
}) {
  const pathname = usePathname()
  const t = useTranslation("PreferencesPage")
  const userSidebarTabs = tabs.filter((tab) =>
    (accountTabs as readonly Tab[]).includes(tab.value),
  )
  const prefSidebarTabs = tabs.filter((tab) =>
    (personalizationTabs as readonly Tab[]).includes(tab.value),
  )

  return (
    <NavSidebar>
      <NavSidebarHeader
        title={t("title")}
        linkComponent={V3Link}
        link={
          canUpdateSettings
            ? {
                href: "/settings?tab=files",
                icon: icon.Settings,
                label: t("settingsPage"),
              }
            : undefined
        }
      />

      <NavSidebarBody className="pt-0">
        <NavSidebarSearch
          placeholder={t("searchPreferences")}
          value={searchQuery}
          onChange={onSearchChange}
        />

        {userSidebarTabs.length > 0 && (
          <NavSidebarGroup label={t("sidebar.user")}>
            <NavSidebarList
              pathname={pathname}
              linkComponent={V3Link}
              tabs={userSidebarTabs}
              activeTab={activeTab}
              onTabChange={onTabChange}
            />
          </NavSidebarGroup>
        )}

        {prefSidebarTabs.length > 0 && (
          <NavSidebarGroup label={t("sidebar.preferences")}>
            <NavSidebarList
              pathname={pathname}
              linkComponent={V3Link}
              tabs={prefSidebarTabs}
              activeTab={activeTab}
              onTabChange={onTabChange}
            />
          </NavSidebarGroup>
        )}

        {tabs.length === 0 && (
          <NavSidebarEmpty>{t("sidebar.noMatches")}</NavSidebarEmpty>
        )}
      </NavSidebarBody>
    </NavSidebar>
  )
}
