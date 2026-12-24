"use client"

import { useLocale } from "next-intl"
import { Controller, useWatch } from "react-hook-form"

import {
  CTC_DTYPES,
  ctcModelLanguages,
} from "@storyteller/ghost-story/constants"
import { useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@storyteller/web-ui/field"
import { InfoTip } from "@storyteller/web-ui/info-tip"
import { Input } from "@storyteller/web-ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@storyteller/web-ui/select"
import { Switch } from "@storyteller/web-ui/switch"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@storyteller/web-ui/tabs"

import { type ProcessRestart } from "@/app/(v3)/v3/_/components/books/BookDetails/useProcessingRun"
import { type ReadaloudLocationType } from "@/database/settingsTypes"
import { usePermissions } from "@/hooks/usePermissions"
import {
  useGetServerCapabilitiesQuery,
  useTestCtcServerMutation,
} from "@/store/api"

import {
  LockTooltip,
  SettingsFormField,
  useSettingsForm,
} from "./SettingsFormProvider"
import {
  AdvancedFields,
  SettingsCard,
  SettingsLink,
  SettingsSection,
} from "./shared"

export function ProcessingSettingsFields({
  collapsible = false,
  restart,
  showAutoAlign = false,
}: {
  collapsible?: boolean
  restart?: ProcessRestart
  showAutoAlign?: boolean
} = {}) {
  const tt = useTranslation("SettingsPage.tabs.processing.sections.alignment")

  const keepsAnalysis = restart === "sync"
  const showTranscription = !keepsAnalysis

  return (
    <SettingsSection id="alignment">
      <SettingsCard collapsible={collapsible} defaultOpen title={tt("title")}>
        {showAutoAlign && (
          <SettingsFormField
            name="autoAlign"
            label={tt("autoAlign")}
            description={tt("autoAlignDescription")}
            tip={tt("autoAlignTip")}
            render={(field, _fieldState, isLocked) => (
              <Switch
                checked={field.value}
                onCheckedChange={(checked) => {
                  field.onChange(checked)
                }}
                disabled={isLocked}
              />
            )}
          />
        )}

        <CtcAlignerSettings restart={restart} />

        <AdvancedFields>
          {showTranscription && <CtcAdvancedFields />}

          <SettingsFormField
            name="alignmentAutoExclude"
            label={tt("autoExclude")}
            description={tt("autoExcludeDescription")}
            tip={tt("autoExcludeTip")}
            render={(field, _fieldState, isLocked) => (
              <Switch
                checked={field.value ?? true}
                onCheckedChange={(checked) => {
                  field.onChange(checked)
                }}
                disabled={isLocked}
              />
            )}
          />
        </AdvancedFields>
      </SettingsCard>
    </SettingsSection>
  )
}

function CtcAlignerSettings({ restart }: { restart?: ProcessRestart }) {
  const t = useTranslation("SettingsPage.tabs.processing.sections.alignment")

  if (restart === "sync") return null

  return (
    <SettingsFormField
      name="ctcEngine"
      label={t("ctcEngine")}
      render={(field, _fieldState, isLocked) => (
        <Tabs
          value={field.value ?? "ctc-local"}
          onValueChange={(value) => {
            if (typeof value === "string" && !isLocked) field.onChange(value)
          }}
        >
          <TabsList className="w-full">
            <TabsTrigger value="ctc-local">{t("tabLocal")}</TabsTrigger>
            <TabsTrigger value="ctc-server">{t("tabRemote")}</TabsTrigger>
          </TabsList>
          <TabsContent value="ctc-local" className="space-y-4 pt-2">
            <FieldDescription>
              {t("ctcEngines.ctc-local.description")}
            </FieldDescription>
            <CtcDeviceField />
          </TabsContent>
          <TabsContent value="ctc-server" className="space-y-4 pt-2">
            <FieldDescription>
              {t("ctcEngines.ctc-server.description")}
            </FieldDescription>
            <CtcServerSettings />
          </TabsContent>
        </Tabs>
      )}
    />
  )
}

function CtcDeviceField() {
  const t = useTranslation("SettingsPage.tabs.processing.sections.alignment")
  const { capabilities: initialCapabilities } = useSettingsForm()
  const { data: fetchedCapabilities } = useGetServerCapabilitiesQuery(
    undefined,
    { skip: initialCapabilities !== undefined },
  )
  const capabilities = initialCapabilities ?? fetchedCapabilities

  const available = capabilities?.ctcDevices.available ?? []
  const deviceOptions = available.map((value) => ({
    value,
    label: t(`ctcDevices.${value}`),
  }))

  return (
    <SettingsFormField
      name="ctcDevice"
      label={t("ctcDevice")}
      description={t("ctcDeviceDescription")}
      render={(field, fieldState, isLocked) => (
        <Select
          items={deviceOptions}
          value={
            available.some((device) => device === field.value)
              ? (field.value ?? "")
              : (capabilities?.ctcDevices.default ?? "")
          }
          onValueChange={(value) => {
            field.onChange(value)
          }}
          disabled={isLocked}
          aria-invalid={fieldState.invalid}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {deviceOptions.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  )
}

function CtcServerSettings() {
  const t = useTranslation("SettingsPage.tabs.processing.sections.alignment")
  const uploadT = useTranslation("SettingsPage.tabs.server.sections.upload")
  const { form, lockedSettings } = useSettingsForm()
  const url = useWatch({ control: form.control, name: "ctcServerUrl" })
  const apiKey = useWatch({ control: form.control, name: "ctcServerApiKey" })
  const maxChunkSizeValue = useWatch({
    control: form.control,
    name: "ctcServerMaxChunkSize",
  })
  const isMaxChunkSizeLocked = lockedSettings.has("ctcServerMaxChunkSize")
  const [testServer, { data, error, isLoading }] = useTestCtcServerMutation()

  const errorMessage =
    error && "data" in error
      ? ((error.data as { error?: string } | undefined)?.error ??
        t("ctcServerUnreachable"))
      : error
        ? t("ctcServerUnreachable")
        : null

  return (
    <>
      <SettingsFormField
        name="ctcServerUrl"
        label={t("ctcServerUrl")}
        description={t("ctcServerUrlDescription")}
        render={(field, fieldState, isLocked) => (
          <Input
            id="ctcServerUrl"
            disabled={isLocked}
            {...field}
            value={field.value || ""}
            aria-invalid={fieldState.invalid}
          />
        )}
      />
      <SettingsFormField
        name="ctcServerApiKey"
        label={t("ctcServerApiKey")}
        description={t("ctcServerApiKeyDescription")}
        render={(field, fieldState, isLocked) => (
          <Input
            id="ctcServerApiKey"
            type="password"
            disabled={isLocked}
            {...field}
            value={field.value || ""}
            aria-invalid={fieldState.invalid}
          />
        )}
      />
      <Field orientation="horizontal" data-disabled={isMaxChunkSizeLocked}>
        <Switch
          id="enableCtcMaxChunkSize"
          disabled={isMaxChunkSizeLocked}
          checked={maxChunkSizeValue !== null}
          onCheckedChange={(checked) => {
            form.setValue(
              "ctcServerMaxChunkSize",
              checked ? 100_000_000 : null,
              { shouldDirty: true },
            )
          }}
        />
        <div className="space-y-1">
          <FieldLabel htmlFor="enableCtcMaxChunkSize">
            {uploadT("enableMaxChunkSize")}
            {isMaxChunkSizeLocked && <LockTooltip />}
          </FieldLabel>
          <FieldDescription>
            {uploadT("enableMaxChunkSizeDescription")}
          </FieldDescription>
        </div>
      </Field>
      {maxChunkSizeValue !== null && (
        <SettingsFormField
          name="ctcServerMaxChunkSize"
          label={uploadT("maxChunkSize")}
          tip={uploadT("maxChunkSizeTip")}
          render={(field, fieldState, isLocked) => (
            <Input
              id="ctcServerMaxChunkSize"
              type="number"
              disabled={isLocked || isMaxChunkSizeLocked}
              value={field.value ?? ""}
              onChange={(e) => {
                field.onChange(parseInt(e.target.value) || null)
              }}
              aria-invalid={fieldState.invalid}
            />
          )}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={!url || !apiKey || isLoading}
          onClick={() => {
            void testServer({ url: url ?? "", apiKey: apiKey ?? "" })
          }}
        >
          {t("ctcServerTest")}
        </Button>
        {!isLoading && data && !error && (
          <span className="text-muted-foreground text-xs">
            {t("ctcServerConnected", {
              device: t(`ctcDevices.${data.device}`),
            })}
          </span>
        )}
        {!isLoading && errorMessage && (
          <span className="text-destructive text-xs">{errorMessage}</span>
        )}
      </div>
    </>
  )
}

function CtcAdvancedFields() {
  const t = useTranslation("SettingsPage.tabs.processing.sections.alignment")
  const locale = useLocale()

  const modelOptions = [
    { value: "quartznet15x5" as const, label: t("ctcModels.quartznet15x5") },
    { value: "mms" as const, label: t("ctcModels.mms") },
  ]

  const dtypeOptions = ["auto", ...CTC_DTYPES].map((value) => ({
    value,
    label: t(`ctcDtypes.${value as "auto" | (typeof CTC_DTYPES)[number]}`),
  }))

  const languageNames = new Intl.DisplayNames([locale], { type: "language" })

  return (
    <>
      <SettingsFormField
        name="ctcModel"
        label={t("ctcModel")}
        tip={t("ctcModelTip")}
        render={(field, fieldState, isLocked) => {
          const family = field.value ?? "quartznet15x5"
          return (
            <>
              <Select
                items={modelOptions}
                value={family}
                onValueChange={(value) => {
                  field.onChange(value)
                }}
                disabled={isLocked}
                aria-invalid={fieldState.invalid}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {modelOptions.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {family !== "mms" && (
                <FieldDescription>
                  {t("ctcModelLanguages", {
                    languages: ctcModelLanguages(family)
                      .map((language) => languageNames.of(language) ?? language)
                      .join(", "),
                  })}
                </FieldDescription>
              )}
            </>
          )
        }}
      />
      <SettingsFormField
        name="ctcDtype"
        label={t("ctcDtype")}
        description={t("ctcDtypeDescription")}
        tip={t("ctcDtypeTip")}
        render={(field, fieldState, isLocked) => (
          <Select
            items={dtypeOptions}
            value={field.value ?? "auto"}
            onValueChange={(value) => {
              field.onChange(value === "auto" ? null : value)
            }}
            disabled={isLocked}
            aria-invalid={fieldState.invalid}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {dtypeOptions.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      <SettingsFormField
        name="ctcBatchSize"
        label={t("ctcBatchSize")}
        description={t("ctcBatchSizeDescription")}
        tip={t("ctcBatchSizeTip")}
        render={(field, fieldState, isLocked) => (
          <Input
            id="ctcBatchSize"
            type="number"
            min={1}
            max={16}
            placeholder={t("ctcBatchSizePlaceholder")}
            disabled={isLocked}
            {...field}
            value={field.value ?? ""}
            onChange={(e) => {
              field.onChange(
                e.target.value === ""
                  ? null
                  : Math.max(1, parseInt(e.target.value) || 1),
              )
            }}
            aria-invalid={fieldState.invalid}
          />
        )}
      />
    </>
  )
}

export function ReadaloudSection() {
  const tr = useTranslation("SettingsPage.tabs.processing.sections.readaloud")
  const { form, lockedSettings } = useSettingsForm()

  const permissions = usePermissions()

  const locationType = useWatch({
    control: form.control,
    name: "readaloudLocationType",
  })
  const location = useWatch({
    control: form.control,
    name: "readaloudLocation",
  })
  const locationPreview =
    locationType === "SUFFIX"
      ? `book${location}.epub`
      : `${location.replace(/\/+$/, "")}/book.epub`

  const readaloudLocationOptions = [
    { value: "SUFFIX", label: tr("locationTypeSuffix") },
    { value: "SIBLING_FOLDER", label: tr("locationTypeSiblingFolder") },
    { value: "CUSTOM_FOLDER", label: tr("locationTypeCustomFolder") },
    { value: "INTERNAL", label: tr("locationTypeInternal") },
  ] as const satisfies { value: ReadaloudLocationType; label: string }[]

  return (
    <SettingsSection id="readaloud">
      <SettingsCard title={tr("title")} description={tr("description")}>
        <SettingsFormField
          name="readaloudLocationType"
          label={tr("locationType")}
          render={(field, _, isLocked) => (
            <Select
              items={readaloudLocationOptions}
              disabled={isLocked}
              value={field.value}
              onValueChange={(value) => {
                if (!value) return

                field.onChange(value)
                switch (value) {
                  case "SUFFIX":
                    form.setValue("readaloudLocation", " (readaloud)", {
                      shouldDirty: true,
                    })
                    break
                  case "SIBLING_FOLDER":
                    form.setValue("readaloudLocation", "readaloud", {
                      shouldDirty: true,
                    })
                    break
                  case "CUSTOM_FOLDER":
                    form.setValue("readaloudLocation", "/readalouds", {
                      shouldDirty: true,
                    })
                    break
                  case "INTERNAL":
                    form.setValue("readaloudLocation", "", {
                      shouldDirty: true,
                    })
                    break
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {readaloudLocationOptions.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />

        {locationType !== "INTERNAL" && (
          <SettingsFormField
            name="readaloudLocation"
            label={
              locationType === "SUFFIX"
                ? tr("locationTypeSuffix")
                : locationType === "SIBLING_FOLDER"
                  ? tr("locationTypeSiblingFolder")
                  : tr("locationTypeCustomFolder")
            }
            render={(field, fieldState, isLocked) => (
              <>
                <Input
                  id="readaloudLocation"
                  disabled={isLocked}
                  {...field}
                  aria-invalid={fieldState.invalid}
                />
                <FieldDescription>
                  {tr("previewLabel")}{" "}
                  <code className="font-mono">{locationPreview}</code>
                </FieldDescription>
              </>
            )}
          />
        )}

        <Controller
          name="cleanCacheAfterReadaloud"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field
              orientation="horizontal"
              data-invalid={fieldState.invalid}
              data-disabled={lockedSettings.has("cleanCacheAfterReadaloud")}
            >
              <Switch
                id="cleanCacheAfterReadaloud"
                disabled={lockedSettings.has("cleanCacheAfterReadaloud")}
                checked={field.value}
                onCheckedChange={field.onChange}
              />
              <div className="space-y-1">
                <FieldLabel htmlFor="cleanCacheAfterReadaloud">
                  {tr("cleanCacheAfterReadaloud")}
                  <InfoTip>{tr("cleanCacheAfterReadaloudTip")}</InfoTip>
                  {lockedSettings.has("cleanCacheAfterReadaloud") && (
                    <LockTooltip />
                  )}
                </FieldLabel>
                <FieldDescription>
                  {tr("cleanCacheAfterReadaloudDescription")}
                </FieldDescription>
              </div>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {permissions?.bookProcess && (
          <SettingsLink section="caches">{tr("clearCacheLink")}</SettingsLink>
        )}
      </SettingsCard>
    </SettingsSection>
  )
}
