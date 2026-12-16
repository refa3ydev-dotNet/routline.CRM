"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  AlertTriangle,
  Check,
  Copy,
  Key,
  Mail,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  Webhook as WebhookIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { getSaBadgeClassName } from "@/lib/badge-colors"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/shared/FormField"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaDateTime,
  saEmailTemplateLabel,
  saPlanLabel,
  saWebhookEventLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
  type SuperAdminDir,
} from "@/lib/super-admin-i18n"
import {
  superAdminSettingsService,
  type PlatformApiKeyDto,
  type PlatformEmailTemplateDto,
  type PlatformGeneralSettingsDto,
  type PlatformSettingsOverviewDto,
  type PlatformWebhookDto,
} from "@/services/super-admin/settings"
import type { TenantPlan } from "@/services/super-admin/tenants"
import type { ServiceError } from "@/lib/types/crm"

// --- Section: General Platform Settings -------------------------------

function GeneralSettingsSection({
  settings,
  language,
  dir,
  onSaved,
  onConflict,
}: {
  settings: PlatformGeneralSettingsDto
  language: string
  dir: SuperAdminDir
  onSaved: (updated: PlatformGeneralSettingsDto) => void
  onConflict: () => void
}) {
  const [platformName, setPlatformName] = React.useState(settings.platform_name)
  const [supportEmail, setSupportEmail] = React.useState(settings.support_email)
  const [defaultTrialDays, setDefaultTrialDays] = React.useState(settings.default_trial_days)
  const [defaultPlanCode, setDefaultPlanCode] = React.useState<TenantPlan>(settings.default_plan_code)
  const [saving, setSaving] = React.useState(false)
  const [errors, setErrors] = React.useState<{
    platformName?: string
    supportEmail?: string
    defaultTrialDays?: string
  }>({})

  const handleSave = async () => {
    const nextErrors: typeof errors = {}
    const trimmedName = platformName.trim()
    const trimmedEmail = supportEmail.trim()
    const trialDays = Number(defaultTrialDays)

    if (!trimmedName) {
      nextErrors.platformName = superAdminText(language, "settings.validation.platformNameRequired")
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.supportEmail = superAdminText(language, "settings.validation.supportEmailInvalid")
    }
    if (!Number.isFinite(trialDays) || trialDays < 1 || trialDays > 90) {
      nextErrors.defaultTrialDays = superAdminText(language, "settings.validation.trialDaysRange")
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    try {
      const updated = await superAdminSettingsService.updateGeneral(
        {
          platform_name: trimmedName,
          support_email: trimmedEmail,
          default_trial_days: trialDays,
          default_plan_code: defaultPlanCode,
        },
        settings.version
      )
      toast.success(superAdminText(language, "settings.savedToast"))
      onSaved(updated)
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      if (se.status === 412 || se.status === 409) {
        onConflict()
      }
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Settings2 className="h-4 w-4 text-primary" />
          </div>
          <CardTitle className="text-[15px] font-bold text-foreground">
            {superAdminText(language, "settings.generalTitle")}
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label={superAdminText(language, "settings.platformName")}
            required
            error={errors.platformName}
          >
            <Input
              aria-invalid={Boolean(errors.platformName)}
              value={platformName}
              onChange={(e) => {
                setPlatformName(e.target.value)
                setErrors((prev) => ({ ...prev, platformName: undefined }))
              }}
              className={`h-8 text-[13px] ${
                errors.platformName ? "border-destructive focus-visible:ring-destructive" : ""
              }`}
            />
          </FormField>
          <FormField
            label={superAdminText(language, "settings.supportEmail")}
            required
            error={errors.supportEmail}
          >
            <Input
              type="email"
              dir="ltr"
              aria-invalid={Boolean(errors.supportEmail)}
              value={supportEmail}
              onChange={(e) => {
                setSupportEmail(e.target.value)
                setErrors((prev) => ({ ...prev, supportEmail: undefined }))
              }}
              className={`h-8 text-[13px] ${
                errors.supportEmail ? "border-destructive focus-visible:ring-destructive" : ""
              }`}
            />
          </FormField>
          <FormField
            label={superAdminText(language, "settings.defaultTrialDays")}
            required
            error={errors.defaultTrialDays}
          >
            <Input
              type="number"
              min={1}
              max={90}
              aria-invalid={Boolean(errors.defaultTrialDays)}
              value={defaultTrialDays}
              onChange={(e) => {
                setDefaultTrialDays(Number(e.target.value))
                setErrors((prev) => ({ ...prev, defaultTrialDays: undefined }))
              }}
              className={`h-8 text-[13px] ${
                errors.defaultTrialDays ? "border-destructive focus-visible:ring-destructive" : ""
              }`}
            />
          </FormField>
          <FormField label={superAdminText(language, "settings.defaultPlan")}>
            <Select
              value={defaultPlanCode}
              onValueChange={(v) => setDefaultPlanCode(v as TenantPlan)}
            >
              <SelectTrigger className="h-8 text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent dir={dir}>
                <SelectItem value="starter">{saPlanLabel(language, "starter")}</SelectItem>
                <SelectItem value="pro">{saPlanLabel(language, "pro")}</SelectItem>
                <SelectItem value="enterprise">{saPlanLabel(language, "enterprise")}</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>
        <div className="flex justify-end pt-2">
          <Button
            size="sm"
            className="h-8 px-4 text-[12px] font-bold"
            onClick={handleSave}
            disabled={saving}
          >
            {saving
              ? superAdminText(language, "common.saving")
              : superAdminText(language, "common.saveChanges")}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// --- Section: Email Templates -----------------------------------------

function EmailTemplatesSection({
  templates,
  language,
  dir,
  onUpdated,
  onConflict,
}: {
  templates: PlatformEmailTemplateDto[]
  language: string
  dir: SuperAdminDir
  onUpdated: (updated: PlatformEmailTemplateDto) => void
  onConflict: () => void
}) {
  const [editOpen, setEditOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<PlatformEmailTemplateDto | null>(null)
  const [subject, setSubject] = React.useState("")
  const [body, setBody] = React.useState("")
  const [saving, setSaving] = React.useState(false)
  const [templateErrors, setTemplateErrors] = React.useState<{
    subject?: string
    body?: string
  }>({})

  const handleEdit = (template: PlatformEmailTemplateDto) => {
    setEditing(template)
    setSubject(template.subject)
    setBody(template.body)
    setTemplateErrors({})
    setEditOpen(true)
  }

  const handleSave = async () => {
    if (!editing) return
    const nextErrors: typeof templateErrors = {}
    if (!subject.trim()) {
      nextErrors.subject = superAdminText(language, "settings.validation.subjectRequired")
    }
    if (!body.trim()) {
      nextErrors.body = superAdminText(language, "settings.validation.bodyRequired")
    }
    setTemplateErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    try {
      const updated = await superAdminSettingsService.updateEmailTemplate(
        editing.code,
        { subject: subject.trim(), body },
        editing.version
      )
      toast.success(superAdminText(language, "settings.updatedToast"))
      setEditOpen(false)
      onUpdated(updated)
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      if (se.status === 412 || se.status === 409) {
        onConflict()
      }
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Mail className="h-4 w-4 text-primary" />
          </div>
          <CardTitle className="text-[15px] font-bold text-foreground">
            {superAdminText(language, "settings.templatesTitle")}
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-0">
          {templates.map((t) => (
            <div
              key={t.code}
              className="flex items-center justify-between gap-4 py-3 border-b border-border last:border-b-0"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-medium text-foreground">
                    {saEmailTemplateLabel(language, t.code)}
                  </p>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                    {t.source}
                  </Badge>
                </div>
                <p className="text-[12px] text-muted-foreground truncate max-w-[440px]">
                  {superAdminText(language, "settings.subjectPrefix")} {t.subject}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {superAdminText(language, "settings.lastEdited", {
                    date: t.updated_at
                      ? formatSaDateTime(language, t.updated_at)
                      : superAdminText(language, "common.never"),
                  })}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs shrink-0"
                onClick={() => handleEdit(t)}
              >
                {superAdminText(language, "common.edit")}
              </Button>
            </div>
          ))}
        </div>

        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="sm:max-w-lg" dir={dir}>
            <DialogHeader>
              <DialogTitle>
                {superAdminText(language, "settings.editTemplateTitle")} —{" "}
                {editing ? saEmailTemplateLabel(language, editing.code) : ""}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <FormField
                label={superAdminText(language, "settings.subject")}
                required
                error={templateErrors.subject}
              >
                <Input
                  aria-invalid={Boolean(templateErrors.subject)}
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value)
                    setTemplateErrors((prev) => ({ ...prev, subject: undefined }))
                  }}
                  className={`h-8 text-[13px] ${
                    templateErrors.subject ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                />
              </FormField>
              <div className="space-y-2">
                <FormField
                  label={superAdminText(language, "settings.body")}
                  required
                  error={templateErrors.body}
                >
                  <Textarea
                    aria-invalid={Boolean(templateErrors.body)}
                    value={body}
                    onChange={(e) => {
                      setBody(e.target.value)
                      setTemplateErrors((prev) => ({ ...prev, body: undefined }))
                    }}
                    rows={8}
                    className={`text-[13px] font-mono resize-y ${
                      templateErrors.body ? "border-destructive focus-visible:ring-destructive" : ""
                    }`}
                  />
                </FormField>
                {editing && editing.placeholders.length > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    {superAdminText(language, "settings.availableTokens")}:{" "}
                    <bdi dir="ltr" className="font-mono">
                      {editing.placeholders.map((p) => `{{${p}}}`).join(", ")}
                    </bdi>
                  </p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-[12px] font-bold"
                onClick={() => setEditOpen(false)}
                disabled={saving}
              >
                {superAdminText(language, "common.cancel")}
              </Button>
              <Button
                size="sm"
                className="h-8 text-[12px] font-bold"
                onClick={handleSave}
                disabled={saving}
              >
                {saving
                  ? superAdminText(language, "common.saving")
                  : superAdminText(language, "common.saveChanges")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}

// --- Section: API Keys ------------------------------------------------

function ApiKeysSection({
  keys,
  language,
  dir,
  onRefresh,
}: {
  keys: PlatformApiKeyDto[]
  language: string
  dir: SuperAdminDir
  onRefresh: () => void
}) {
  const [createOpen, setCreateOpen] = React.useState(false)
  const [newKeyName, setNewKeyName] = React.useState("")
  const [keyNameError, setKeyNameError] = React.useState<string | undefined>(undefined)
  const [fullKey, setFullKey] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)
  const [creating, setCreating] = React.useState(false)

  const [revokeTarget, setRevokeTarget] = React.useState<PlatformApiKeyDto | null>(null)
  const [revokeOpen, setRevokeOpen] = React.useState(false)
  const [revoking, setRevoking] = React.useState(false)

  const handleGenerate = async () => {
    if (!newKeyName.trim()) {
      setKeyNameError(superAdminText(language, "settings.validation.keyNameRequired"))
      return
    }
    setKeyNameError(undefined)
    setCreating(true)
    try {
      const result = await superAdminSettingsService.createApiKey(newKeyName.trim())
      setFullKey(result.full_key)
      setNewKeyName("")
      onRefresh()
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setCreating(false)
    }
  }

  const handleCopyKey = async () => {
    if (!fullKey) return
    try {
      await navigator.clipboard.writeText(fullKey)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error(superAdminText(language, "common.saveFailed"))
    }
  }

  const handleRevoke = async () => {
    if (!revokeTarget) return
    setRevoking(true)
    try {
      await superAdminSettingsService.revokeApiKey(revokeTarget.id)
      toast.success(superAdminText(language, "settings.revokedToast"))
      setRevokeOpen(false)
      setRevokeTarget(null)
      onRefresh()
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setRevoking(false)
    }
  }

  const handleCloseKeyDialog = () => {
    setCreateOpen(false)
    setFullKey(null)
    setCopied(false)
  }

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Key className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="text-[15px] font-bold text-foreground">
              {superAdminText(language, "settings.apiKeysTitle")}
            </CardTitle>
          </div>
          <Button
            size="sm"
            className="h-8 px-3 text-[12px] font-bold gap-1.5"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            {superAdminText(language, "settings.generateNewKey")}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {keys.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {superAdminText(language, "common.noResults")}
          </p>
        ) : (
          <div className="space-y-0">
            {keys.map((k) => {
              const isActive = k.status === "active"
              return (
                <div
                  key={k.id}
                  className="flex items-center justify-between gap-4 py-3 border-b border-border last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-medium text-foreground">
                        {k.name}
                      </p>
                      <Badge
                        variant="outline"
                        className={
                          isActive
                            ? "text-[10px] px-1.5 py-0 " +
                              getSaBadgeClassName("sa:api_key_status", "active")
                            : "text-[10px] px-1.5 py-0 " +
                              getSaBadgeClassName("sa:api_key_status", "inactive")
                        }
                      >
                        {isActive
                          ? superAdminText(language, "settings.keyStatus.active")
                          : superAdminText(language, "settings.keyStatus.revoked")}
                      </Badge>
                    </div>
                    <p className="text-[12px] text-muted-foreground font-mono">
                      <bdi dir="ltr">{k.key_prefix}••••••••</bdi>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {superAdminText(language, "settings.createdAt")}:{" "}
                      {formatSaDateTime(language, k.created_at)} ·{" "}
                      {superAdminText(language, "settings.lastUsed")}:{" "}
                      {k.last_used_at
                        ? formatSaDateTime(language, k.last_used_at)
                        : superAdminText(language, "common.never")}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`h-7 px-2 text-xs shrink-0 ${
                      !isActive
                        ? "text-muted-foreground cursor-not-allowed"
                        : "text-status-danger hover:text-status-danger/80 hover:bg-badge-danger-bg"
                    }`}
                    disabled={!isActive}
                    onClick={() => {
                      setRevokeTarget(k)
                      setRevokeOpen(true)
                    }}
                  >
                    {superAdminText(language, "security.revoke")}
                  </Button>
                </div>
              )
            })}
          </div>
        )}

        {/* Generate Key Dialog */}
        <Dialog open={createOpen} onOpenChange={(open) => !open && handleCloseKeyDialog()}>
          <DialogContent className="sm:max-w-md" dir={dir}>
            <DialogHeader>
              <DialogTitle>{superAdminText(language, "settings.generateNewKey")}</DialogTitle>
            </DialogHeader>
            {fullKey ? (
              <div className="space-y-4 py-2">
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-[12px] text-muted-foreground mb-2">
                    {superAdminText(language, "settings.oneTimeNotice")}
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-[13px] font-mono bg-background px-2 py-1.5 rounded border border-border break-all">
                      <bdi dir="ltr">{fullKey}</bdi>
                    </code>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 shrink-0"
                      onClick={handleCopyKey}
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-status-success" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    size="sm"
                    className="h-8 text-[12px] font-bold"
                    onClick={handleCloseKeyDialog}
                  >
                    {superAdminText(language, "common.done")}
                  </Button>
                </DialogFooter>
              </div>
            ) : (
              <>
                <div className="space-y-2 py-2">
                  <FormField
                    label={superAdminText(language, "settings.keyName")}
                    required
                    error={keyNameError}
                  >
                    <Input
                      aria-invalid={Boolean(keyNameError)}
                      value={newKeyName}
                      onChange={(e) => {
                        setNewKeyName(e.target.value)
                        setKeyNameError(undefined)
                      }}
                      placeholder={superAdminText(language, "settings.keyNamePlaceholder")}
                      className={`h-8 text-[13px] ${
                        keyNameError ? "border-destructive focus-visible:ring-destructive" : ""
                      }`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          void handleGenerate()
                        }
                      }}
                    />
                  </FormField>
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-[12px] font-bold"
                    onClick={handleCloseKeyDialog}
                    disabled={creating}
                  >
                    {superAdminText(language, "common.cancel")}
                  </Button>
                  <Button
                    size="sm"
                    className="h-8 text-[12px] font-bold"
                    onClick={handleGenerate}
                    disabled={creating}
                  >
                    {creating
                      ? superAdminText(language, "common.saving")
                      : superAdminText(language, "settings.generate")}
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Revoke Confirmation */}
        <AlertDialog open={revokeOpen} onOpenChange={setRevokeOpen}>
          <AlertDialogContent dir={dir}>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {superAdminText(language, "settings.revokeConfirmTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {superAdminText(language, "settings.revokeConfirmBody", {
                  name: revokeTarget?.name ?? "",
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={revoking}>
                {superAdminText(language, "common.cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleRevoke}
                disabled={revoking}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {superAdminText(language, "security.revoke")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  )
}

// --- Section: Webhooks ------------------------------------------------

function WebhooksSection({
  webhooks,
  availableEvents,
  language,
  dir,
  onRefresh,
  onConflict,
}: {
  webhooks: PlatformWebhookDto[]
  availableEvents: string[]
  language: string
  dir: SuperAdminDir
  onRefresh: () => void
  onConflict: () => void
}) {
  const [addOpen, setAddOpen] = React.useState(false)
  const [webhookUrl, setWebhookUrl] = React.useState("")
  const [selectedEvents, setSelectedEvents] = React.useState<string[]>([])
  const [webhookErrors, setWebhookErrors] = React.useState<{
    url?: string
    events?: string
  }>({})
  const [creating, setCreating] = React.useState(false)
  const [togglingId, setTogglingId] = React.useState<string | null>(null)
  // The PATCH response carries the webhook's new version. Keep it until the refreshed overview
  // catches up, so a delete right after a toggle does not send the superseded If-Match (412).
  const [updatedWebhooks, setUpdatedWebhooks] = React.useState<Record<string, PlatformWebhookDto>>({})
  const rows = webhooks.map((w) => {
    const updated = updatedWebhooks[w.id]
    return updated && Date.parse(updated.updated_at) > Date.parse(w.updated_at) ? updated : w
  })

  const [deleteTarget, setDeleteTarget] = React.useState<PlatformWebhookDto | null>(null)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  const handleToggleEvent = (event: string) => {
    setSelectedEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]
    )
    setWebhookErrors((prev) => ({ ...prev, events: undefined }))
  }

  const handleAdd = async () => {
    const nextErrors: typeof webhookErrors = {}
    const trimmedUrl = webhookUrl.trim()
    let validHttpsUrl = false
    try {
      const parsed = new URL(trimmedUrl)
      validHttpsUrl = parsed.protocol === "https:" && Boolean(parsed.hostname)
    } catch {
      validHttpsUrl = false
    }
    if (!validHttpsUrl) {
      nextErrors.url = superAdminText(language, "settings.validation.webhookUrlHttps")
    }
    if (selectedEvents.length === 0) {
      nextErrors.events = superAdminText(language, "settings.validation.webhookEventsRequired")
    }
    setWebhookErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setCreating(true)
    try {
      await superAdminSettingsService.createWebhook({
        endpoint_url: trimmedUrl,
        events: selectedEvents,
      })
      toast.success(superAdminText(language, "settings.webhookCreatedToast"))
      setAddOpen(false)
      setWebhookUrl("")
      setSelectedEvents([])
      setWebhookErrors({})
      onRefresh()
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setCreating(false)
    }
  }

  const handleToggle = async (webhook: PlatformWebhookDto) => {
    setTogglingId(webhook.id)
    try {
      const updated = await superAdminSettingsService.updateWebhook(
        webhook.id,
        { is_active: !webhook.is_active },
        webhook.version
      )
      setUpdatedWebhooks((prev) => ({ ...prev, [updated.id]: updated }))
      toast.success(
        updated.is_active
          ? superAdminText(language, "settings.webhookEnabledToast")
          : superAdminText(language, "settings.webhookDisabledToast")
      )
      onRefresh()
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      if (se.status === 412 || se.status === 409) {
        onConflict()
      }
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await superAdminSettingsService.deleteWebhook(deleteTarget.id, deleteTarget.version)
      toast.success(superAdminText(language, "settings.webhookDeletedToast"))
      setDeleteOpen(false)
      setDeleteTarget(null)
      onRefresh()
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      if (se.status === 412 || se.status === 409) {
        onConflict()
      }
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <WebhookIcon className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="text-[15px] font-bold text-foreground">
              {superAdminText(language, "settings.webhooksTitle")}
            </CardTitle>
          </div>
          <Button
            size="sm"
            className="h-8 px-3 text-[12px] font-bold gap-1.5"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            {superAdminText(language, "settings.addWebhook")}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {superAdminText(language, "common.noResults")}
          </p>
        ) : (
          <div className="space-y-0">
            {rows.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-4 py-3 border-b border-border last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground font-mono truncate max-w-[440px]">
                    <bdi dir="ltr">{w.endpoint_url}</bdi>
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {w.events.map((event) => (
                      <Badge
                        key={event}
                        variant="outline"
                        className="text-[10px] px-1.5 py-0 bg-muted text-muted-foreground"
                      >
                        {saWebhookEventLabel(language, event)}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {superAdminText(language, "settings.lastTriggered")}:{" "}
                    {w.last_triggered_at
                      ? formatSaDateTime(language, w.last_triggered_at)
                      : superAdminText(language, "common.never")}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Switch
                    size="sm"
                    checked={w.is_active}
                    disabled={togglingId === w.id}
                    onCheckedChange={() => handleToggle(w)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-[12px] text-status-danger hover:text-status-danger/80 hover:bg-badge-danger-bg"
                    disabled={togglingId === w.id}
                    onClick={() => {
                      setDeleteTarget(w)
                      setDeleteOpen(true)
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add Webhook Dialog */}
        <Dialog
          open={addOpen}
          onOpenChange={(open) => {
            if (!open) setWebhookErrors({})
            setAddOpen(open)
          }}
        >
          <DialogContent className="sm:max-w-md" dir={dir}>
            <DialogHeader>
              <DialogTitle>{superAdminText(language, "settings.addWebhook")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <FormField
                  label={superAdminText(language, "settings.endpointUrl")}
                  required
                  error={webhookErrors.url}
                >
                  <Input
                    dir="ltr"
                    aria-invalid={Boolean(webhookErrors.url)}
                    value={webhookUrl}
                    onChange={(e) => {
                      setWebhookUrl(e.target.value)
                      setWebhookErrors((prev) => ({ ...prev, url: undefined }))
                    }}
                    placeholder={superAdminText(language, "settings.endpointUrlPlaceholder")}
                    className={`h-8 text-[13px] font-mono ${
                      webhookErrors.url ? "border-destructive focus-visible:ring-destructive" : ""
                    }`}
                  />
                </FormField>
                <p className="text-[11px] text-muted-foreground">
                  {superAdminText(language, "settings.httpsOnlyHint")}
                </p>
              </div>
              <div className="space-y-2">
                <FormField
                  label={superAdminText(language, "settings.events")}
                  required
                  error={webhookErrors.events}
                >
                  <div
                    className={`space-y-2 rounded-md p-2 ${
                      webhookErrors.events ? "border border-destructive bg-destructive/5" : ""
                    }`}
                  >
                    {availableEvents.map((event) => (
                      <label
                        key={event}
                        className="flex items-center gap-2.5 cursor-pointer"
                      >
                        <Checkbox
                          checked={selectedEvents.includes(event)}
                          onCheckedChange={() => handleToggleEvent(event)}
                        />
                        <span className="text-[13px] text-foreground">
                          {saWebhookEventLabel(language, event)}{" "}
                          <bdi dir="ltr" className="text-[11px] font-mono text-muted-foreground">
                            ({event})
                          </bdi>
                        </span>
                      </label>
                    ))}
                  </div>
                </FormField>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-[12px] font-bold"
                onClick={() => setAddOpen(false)}
                disabled={creating}
              >
                {superAdminText(language, "common.cancel")}
              </Button>
              <Button
                size="sm"
                className="h-8 text-[12px] font-bold"
                onClick={handleAdd}
                disabled={creating}
              >
                {creating
                  ? superAdminText(language, "common.saving")
                  : superAdminText(language, "settings.addWebhook")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent dir={dir}>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {superAdminText(language, "settings.deleteWebhookTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {superAdminText(language, "settings.deleteWebhookBody", {
                  url: deleteTarget?.endpoint_url ?? "",
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>
                {superAdminText(language, "common.cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {superAdminText(language, "common.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  )
}

// --- Page component ---------------------------------------------------

export default function SettingsPage() {
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [overview, setOverview] = React.useState<PlatformSettingsOverviewDto | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [conflictBanner, setConflictBanner] = React.useState(false)
  const [reloadTick, setReloadTick] = React.useState(0)

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError(null)

      try {
        const data = await superAdminSettingsService.getOverview(controller.signal)
        if (!active) return
        setOverview(data)
        setConflictBanner(false)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [reloadTick, language])

  const triggerRefresh = () => setReloadTick((k) => k + 1)

  return (
    <div className="flex flex-col h-full" dir={dir}>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div>
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "settings.title")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {superAdminText(language, "settings.subtitle")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={triggerRefresh}
          disabled={loading}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {superAdminText(language, "common.reload")}
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto crm-scrollbar">
        <div className="p-6 space-y-6 max-w-5xl">
          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-destructive">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{superAdminErrorText(language, error) ?? superAdminText(language, "common.loadFailed")}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs shrink-0"
                onClick={triggerRefresh}
              >
                {superAdminText(language, "common.retry")}
              </Button>
            </div>
          )}

          {conflictBanner && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{superAdminText(language, "common.versionConflictBanner")}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs shrink-0"
                onClick={() => {
                  setConflictBanner(false)
                  triggerRefresh()
                }}
              >
                {superAdminText(language, "common.reload")}
              </Button>
            </div>
          )}

          {loading && !overview ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              {superAdminText(language, "common.loading")}
            </div>
          ) : overview ? (
            <>
              <GeneralSettingsSection
                key={overview.general.version}
                settings={overview.general}
                language={language}
                dir={dir}
                onSaved={(updated) =>
                  setOverview((prev) => (prev ? { ...prev, general: updated } : prev))
                }
                onConflict={() => setConflictBanner(true)}
              />
              <EmailTemplatesSection
                templates={overview.email_templates}
                language={language}
                dir={dir}
                onUpdated={(updated) =>
                  setOverview((prev) =>
                    prev
                      ? {
                          ...prev,
                          email_templates: prev.email_templates.map((t) =>
                            t.code === updated.code ? updated : t
                          ),
                        }
                      : prev
                  )
                }
                onConflict={() => setConflictBanner(true)}
              />
              <ApiKeysSection
                keys={overview.api_keys}
                language={language}
                dir={dir}
                onRefresh={triggerRefresh}
              />
              <WebhooksSection
                webhooks={overview.webhooks}
                availableEvents={overview.available_webhook_events}
                language={language}
                dir={dir}
                onRefresh={triggerRefresh}
                onConflict={() => setConflictBanner(true)}
              />
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
