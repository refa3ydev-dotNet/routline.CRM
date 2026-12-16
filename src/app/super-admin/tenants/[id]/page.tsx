"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Building2, ArrowLeft, RefreshCw, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { DatePicker } from "@/components/shared/date-picker"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { cn } from "@/lib/utils"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaDate,
  formatSaNumber,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminTenantsService,
  type BillingCurrency,
  type PlatformTenantDto,
  type TenantPlan,
  type TenantStatus,
} from "@/services/super-admin/tenants"
import type { ServiceError } from "@/lib/types/crm"

function buildEditSchema(language: string, currentUserCount: number) {
  return z
    .object({
      plan: z.enum(["starter", "pro", "enterprise"]),
      currency: z.enum(["USD", "EGP"]),
      monthlyPrice: z.number().min(0),
      userLimit: z
        .number()
        .min(
          Math.max(1, currentUserCount),
          superAdminText(language, "tenants.detail.userLimitMinCurrent", { count: currentUserCount })
        )
        .max(100000, superAdminText(language, "tenants.new.userLimitMax")),
      status: z.enum(["active", "trial", "suspended", "churned"]),
      trialEndDate: z.string().optional(),
      suspendedReason: z.string().max(500).optional(),
    })
    .refine(
      (data) => data.status !== "trial" || (!!data.trialEndDate && data.trialEndDate.length > 0),
      {
        message: superAdminText(language, "tenants.new.trialEndDateRequired"),
        path: ["trialEndDate"],
      }
    )
}

type EditTenantValues = z.infer<ReturnType<typeof buildEditSchema>>

export default function ViewEditTenantPage() {
  const params = useParams()
  const router = useRouter()
  const id = String(params.id ?? "")
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [tenant, setTenant] = React.useState<PlatformTenantDto | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [notFound, setNotFound] = React.useState(false)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [conflictBanner, setConflictBanner] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [reloadTick, setReloadTick] = React.useState(0)

  const schema = React.useMemo(
    () => buildEditSchema(language, tenant?.current_user_count ?? 0),
    [language, tenant?.current_user_count]
  )

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<EditTenantValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      plan: "starter",
      currency: "USD",
      monthlyPrice: 0,
      userLimit: 5,
      status: "active",
      trialEndDate: "",
      suspendedReason: "",
    },
  })

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(null)
    setNotFound(false)

    superAdminTenantsService
      .get(id, controller.signal)
      .then((data) => {
        if (!active) return
        setTenant(data)
        setConflictBanner(false)
        reset({
          plan: data.plan,
          currency: data.currency,
          monthlyPrice: data.monthly_price,
          userLimit: data.user_limit,
          status: data.status,
          trialEndDate: data.trial_end_date ?? "",
          suspendedReason: data.suspended_reason ?? "",
        })
      })
      .catch((err) => {
        if (!active || controller.signal.aborted) return
        const parsed = fromThrown(err, superAdminText(language, "common.loadFailed"))
        if (parsed.status === 404) {
          setNotFound(true)
        } else {
          setError(parsed)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [id, reloadTick, reset, language])

  const watchedStatus = watch("status")

  const onSubmit = async (values: EditTenantValues) => {
    if (!tenant) return
    setIsSaving(true)
    setConflictBanner(false)
    try {
      const updated = await superAdminTenantsService.update(
        tenant.id,
        {
          plan: values.plan,
          currency: values.currency,
          monthly_price: values.monthlyPrice,
          user_limit: values.userLimit,
          status: values.status,
          trial_end_date: values.status === "trial" ? values.trialEndDate || null : null,
          suspended_reason:
            values.status === "suspended" || values.status === "churned"
              ? values.suspendedReason?.trim() || null
              : null,
        },
        tenant.version
      )
      setTenant(updated)
      reset({
        plan: updated.plan,
        currency: updated.currency,
        monthlyPrice: updated.monthly_price,
        userLimit: updated.user_limit,
        status: updated.status,
        trialEndDate: updated.trial_end_date ?? "",
        suspendedReason: updated.suspended_reason ?? "",
      })
      toast.success(superAdminText(language, "tenants.detail.updatedToast"))
    } catch (err) {
      const parsed = fromThrown(err, superAdminText(language, "common.saveFailed"))
      if (parsed.status === 412 || parsed.status === 428 || parsed.code === "precondition_failed") {
        setConflictBanner(true)
      }
      toast.error(
        superAdminErrorText(language, parsed, superAdminText(language, "common.saveFailed")) ??
          parsed.message
      )
    } finally {
      setIsSaving(false)
    }
  }

  if (loading) {
    return (
      <div lang={language} dir={dir} className="p-6 space-y-4">
        <div className="h-8 w-56 rounded bg-muted animate-pulse" />
        <div className="h-48 max-w-2xl rounded-lg bg-muted animate-pulse" />
      </div>
    )
  }

  if (notFound) {
    return (
      <div lang={language} dir={dir} className="flex flex-col h-full">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => router.push("/super-admin/tenants")}
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "tenants.detail.notFoundTitle")}
          </h1>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <p className="text-muted-foreground">{superAdminText(language, "tenants.detail.notFoundBody")}</p>
        </div>
      </div>
    )
  }

  if (error || !tenant) {
    return (
      <div lang={language} dir={dir} className="p-6">
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-destructive">
            {superAdminErrorText(language, error, superAdminText(language, "common.loadFailed"))}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)}>
            <RefreshCw className="h-3.5 w-3.5 me-1.5" />
            {superAdminText(language, "common.retry")}
          </Button>
        </div>
      </div>
    )
  }

  const inputClass =
    "h-10 bg-background border-border focus:ring-1 focus:ring-primary focus:border-primary transition-all rounded-md"
  const labelClass = "text-[13px] font-semibold text-foreground"
  const errorClass = "text-[12px] text-destructive font-medium mt-1"
  const helperClass = "text-[12px] text-muted-foreground mt-1"
  const readOnlyClass = "h-10 bg-muted/50 border-border rounded-md cursor-not-allowed"

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => router.push("/super-admin/tenants")}
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 border border-primary/15 shrink-0">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0 text-start">
            <h1 className="text-[15px] font-semibold text-foreground truncate">{tenant.company_name}</h1>
            <p className="text-xs text-muted-foreground">
              {superAdminText(language, "tenants.detail.tenantIdLabel")}:{" "}
              <bdi dir="ltr" className="font-mono">{tenant.id}</bdi>
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto crm-scrollbar">
        <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl mx-auto p-6 space-y-8 text-start">
          {conflictBanner && (
            <div
              role="alert"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-sm text-foreground">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>{superAdminText(language, "common.versionConflictBanner")}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setReloadTick((n) => n + 1)}
              >
                {superAdminText(language, "common.reload")}
              </Button>
            </div>
          )}

          {/* Read-only */}
          <section className="space-y-5">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "tenants.detail.companyAdminInfo")}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "tenants.new.companyName")}</label>
                <Input value={tenant.company_name} readOnly className={readOnlyClass} tabIndex={-1} />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "tenants.col.created")}</label>
                <Input
                  value={formatSaDate(language, tenant.created_at)}
                  readOnly
                  className={cn(readOnlyClass, "tabular-nums")}
                  tabIndex={-1}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "tenants.new.adminFullName")}</label>
                <Input value={tenant.admin_full_name || "—"} readOnly className={readOnlyClass} tabIndex={-1} />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "tenants.new.adminEmail")}</label>
                <Input
                  value={tenant.admin_email || "—"}
                  readOnly
                  dir="ltr"
                  className={readOnlyClass}
                  tabIndex={-1}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "tenants.new.adminPhone")}</label>
                <Input
                  value={tenant.admin_phone || "—"}
                  readOnly
                  dir="ltr"
                  className={readOnlyClass}
                  tabIndex={-1}
                />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "tenants.detail.currentUsersCount")}</label>
                <Input
                  value={formatSaNumber(language, tenant.current_user_count, 0)}
                  readOnly
                  className={cn(readOnlyClass, "tabular-nums")}
                  tabIndex={-1}
                />
              </div>
            </div>
          </section>

          {/* Editable */}
          <section className="space-y-5">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "tenants.detail.planSettings")}
            </h2>

            <div className="space-y-1.5">
              <label className={labelClass}>
                {superAdminText(language, "tenants.new.status")} <span className="text-destructive">*</span>
              </label>
              <Select
                dir={dir}
                value={watchedStatus}
                onValueChange={(v) => {
                  setValue("status", v as TenantStatus, { shouldDirty: true, shouldValidate: true })
                  if (v !== "trial") setValue("trialEndDate", "", { shouldDirty: true })
                }}
              >
                <SelectTrigger className="w-full h-10 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  <SelectItem value="active">{superAdminText(language, "tenants.status.active")}</SelectItem>
                  <SelectItem value="trial">{superAdminText(language, "tenants.status.trial")}</SelectItem>
                  <SelectItem value="suspended">{superAdminText(language, "tenants.status.suspended")}</SelectItem>
                  <SelectItem value="churned">{superAdminText(language, "tenants.status.churned")}</SelectItem>
                </SelectContent>
              </Select>
              {(watchedStatus === "suspended" || watchedStatus === "churned") && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  {superAdminText(language, "tenants.detail.suspensionNotice")}
                </p>
              )}
            </div>

            {watchedStatus === "trial" && (
              <div className="space-y-1.5">
                <label className={labelClass}>
                  {superAdminText(language, "tenants.new.trialEndDate")} <span className="text-destructive">*</span>
                </label>
                <Controller
                  name="trialEndDate"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      dir={dir}
                      value={field.value}
                      onChange={field.onChange}
                      className={cn(inputClass, errors.trialEndDate && "border-destructive")}
                    />
                  )}
                />
                {errors.trialEndDate && <p className={errorClass}>{errors.trialEndDate.message}</p>}
              </div>
            )}

            {(watchedStatus === "suspended" || watchedStatus === "churned") && (
              <div className="space-y-1.5">
                <label htmlFor="suspendedReason" className={labelClass}>
                  {superAdminText(language, "tenants.detail.suspendedReason")}
                </label>
                <Textarea
                  id="suspendedReason"
                  rows={3}
                  {...register("suspendedReason")}
                  placeholder={superAdminText(language, "tenants.detail.suspendedReasonPlaceholder")}
                  className="bg-background text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>
                  {superAdminText(language, "tenants.new.plan")} <span className="text-destructive">*</span>
                </label>
                <Select
                  dir={dir}
                  value={watch("plan")}
                  onValueChange={(v) => setValue("plan", v as TenantPlan, { shouldDirty: true })}
                >
                  <SelectTrigger className="w-full h-10 bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="starter">{superAdminText(language, "tenants.plan.starter")}</SelectItem>
                    <SelectItem value="pro">{superAdminText(language, "tenants.plan.pro")}</SelectItem>
                    <SelectItem value="enterprise">{superAdminText(language, "tenants.plan.enterprise")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>
                  {superAdminText(language, "tenants.new.currency")} <span className="text-destructive">*</span>
                </label>
                <Select
                  dir={dir}
                  value={watch("currency")}
                  onValueChange={(v) => setValue("currency", v as BillingCurrency, { shouldDirty: true })}
                >
                  <SelectTrigger className="w-full h-10 bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="USD">{superAdminText(language, "common.usd")} (USD)</SelectItem>
                    <SelectItem value="EGP">{superAdminText(language, "common.egp")} (EGP)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="monthlyPrice" className={labelClass}>
                  {superAdminText(language, "tenants.new.monthlyPrice")}
                </label>
                <Input
                  id="monthlyPrice"
                  type="number"
                  step="0.01"
                  min={0}
                  dir="ltr"
                  {...register("monthlyPrice", { valueAsNumber: true })}
                  className={cn(inputClass, "tabular-nums")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="userLimit" className={labelClass}>
                  {superAdminText(language, "tenants.new.userLimit")} <span className="text-destructive">*</span>
                </label>
                <Input
                  id="userLimit"
                  type="number"
                  min={Math.max(1, tenant.current_user_count)}
                  max={100000}
                  dir="ltr"
                  {...register("userLimit", { valueAsNumber: true })}
                  className={cn(inputClass, "tabular-nums", errors.userLimit && "border-destructive")}
                />
                {tenant.current_user_count > 0 && (
                  <p className={helperClass}>
                    {superAdminText(language, "tenants.detail.userLimitMinCurrent", {
                      count: tenant.current_user_count,
                    })}
                  </p>
                )}
                {errors.userLimit && <p className={errorClass}>{errors.userLimit.message}</p>}
              </div>
            </div>
          </section>

          <div className="flex items-center gap-3 pb-6">
            <Button type="submit" disabled={isSaving || !isDirty} className="h-9 px-6 font-semibold">
              {isSaving
                ? superAdminText(language, "common.saving")
                : superAdminText(language, "common.saveChanges")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/super-admin/tenants")}
              className="h-9 px-6 font-semibold"
            >
              {superAdminText(language, "common.cancel")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
