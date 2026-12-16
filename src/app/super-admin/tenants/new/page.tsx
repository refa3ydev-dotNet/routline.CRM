"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Building2, ArrowLeft, Eye, EyeOff, Copy, Check, Wand2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
  formatSaCurrency,
  formatSaDate,
  saPlanLabel,
  saTenantStatusLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminTenantsService,
  type BillingCurrency,
  type TenantPlan,
} from "@/services/super-admin/tenants"
import { superAdminSettingsService } from "@/services/super-admin/settings"

const DEFAULT_PRICES: Record<TenantPlan, Record<BillingCurrency, number>> = {
  starter: { USD: 49, EGP: 2400 },
  pro: { USD: 149, EGP: 7400 },
  enterprise: { USD: 399, EGP: 19900 },
}

const DEFAULT_SEATS: Record<TenantPlan, number> = {
  starter: 5,
  pro: 25,
  enterprise: 100,
}

const PASSWORD_COMPLEXITY_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,128}$/

function generateStrongPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"
  const lower = "abcdefghijkmnopqrstuvwxyz"
  const digits = "23456789"
  const symbols = "!@#$%^&*()-_=+"
  const all = upper + lower + digits + symbols

  const pick = (charset: string): string => {
    const buf = new Uint32Array(1)
    window.crypto.getRandomValues(buf)
    return charset[buf[0] % charset.length]
  }

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)]
  for (let i = chars.length; i < length; i++) {
    chars.push(pick(all))
  }

  // Fisher-Yates shuffle with CSPRNG
  const rand = new Uint32Array(chars.length)
  window.crypto.getRandomValues(rand)
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand[i] % (i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join("")
}

const SERVER_ERROR_FIELD_MAP: Record<string, keyof TenantFormValues> = {
  invalid_company_name: "companyName",
  invalid_admin_name: "adminFullName",
  invalid_admin_email: "adminEmail",
  owner_inactive: "adminEmail",
  invalid_admin_phone: "adminPhone",
  invalid_password: "adminPassword",
  owner_account_rejected: "adminPassword",
  invalid_user_limit: "userLimit",
  invalid_price: "monthlyPrice",
  trial_end_date_required: "trialEndDate",
}

function buildTenantSchema(language: string) {
  return z
    .object({
      companyName: z.string().trim().min(1, superAdminText(language, "tenants.new.companyRequired")),
      adminFullName: z.string().trim().min(1, superAdminText(language, "tenants.new.adminNameRequired")),
      adminEmail: z
        .string()
        .trim()
        .min(1, superAdminText(language, "tenants.new.adminEmailRequired"))
        .email(superAdminText(language, "tenants.new.adminEmailInvalid")),
      adminPhone: z.string().optional(),
      adminPassword: z
        .string()
        .optional()
        .refine((v) => !v || v.length >= 12, {
          message: superAdminText(language, "tenants.new.adminPasswordMinLength"),
        })
        .refine((v) => !v || PASSWORD_COMPLEXITY_RE.test(v), {
          message: superAdminText(language, "tenants.new.adminPasswordComplexity"),
        }),
      plan: z.enum(["starter", "pro", "enterprise"]),
      currency: z.enum(["USD", "EGP"]),
      monthlyPrice: z.number().min(0, superAdminText(language, "tenants.new.monthlyPriceMin")),
      userLimit: z
        .number()
        .min(1, superAdminText(language, "tenants.new.userLimitMin"))
        .max(100000, superAdminText(language, "tenants.new.userLimitMax")),
      status: z.enum(["active", "trial"]),
      trialEndDate: z.string().optional(),
    })
    .refine(
      (data) => data.status !== "trial" || (!!data.trialEndDate && data.trialEndDate.length > 0),
      {
        message: superAdminText(language, "tenants.new.trialEndDateRequired"),
        path: ["trialEndDate"],
      }
    )
}

type TenantFormValues = z.infer<ReturnType<typeof buildTenantSchema>>

export default function CreateTenantPage() {
  const router = useRouter()
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [showPassword, setShowPassword] = React.useState(false)
  const [copiedPassword, setCopiedPassword] = React.useState(false)

  const schema = React.useMemo(() => buildTenantSchema(language), [language])

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<TenantFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyName: "",
      adminFullName: "",
      adminEmail: "",
      adminPhone: "",
      adminPassword: "",
      plan: "pro",
      currency: "USD",
      monthlyPrice: DEFAULT_PRICES.pro.USD,
      userLimit: DEFAULT_SEATS.pro,
      status: "active",
      trialEndDate: "",
    },
  })

  const watchedValues = watch()
  const watchedStatus = watchedValues.status

  // Set once the operator picks a plan, so the platform default never overrides their choice.
  const planChosenRef = React.useRef(false)

  const applyPlan = React.useCallback(
    (nextPlan: TenantPlan) => {
      setValue("plan", nextPlan, { shouldValidate: true })
      setValue("monthlyPrice", DEFAULT_PRICES[nextPlan][getValues("currency")])
      setValue("userLimit", DEFAULT_SEATS[nextPlan])
    },
    [getValues, setValue]
  )

  const handlePlanChange = (nextPlan: TenantPlan) => {
    planChosenRef.current = true
    applyPlan(nextPlan)
  }

  // New tenants start on the platform's default plan from Settings (default_plan_code).
  React.useEffect(() => {
    const controller = new AbortController()
    superAdminSettingsService
      .getOverview(controller.signal)
      .then((overview) => {
        const plan = overview.general.default_plan_code
        if (!planChosenRef.current && plan in DEFAULT_SEATS) applyPlan(plan)
      })
      .catch(() => {
        // Keep the built-in plan; the form still works without the platform defaults.
      })
    return () => controller.abort()
  }, [applyPlan])

  const handleCurrencyChange = (nextCurrency: BillingCurrency) => {
    setValue("currency", nextCurrency, { shouldValidate: true })
    setValue("monthlyPrice", DEFAULT_PRICES[watchedValues.plan][nextCurrency])
  }

  const onSubmit = async (values: TenantFormValues) => {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      await superAdminTenantsService.create({
        company_name: values.companyName.trim(),
        admin_full_name: values.adminFullName.trim(),
        admin_email: values.adminEmail.trim(),
        admin_phone: values.adminPhone?.trim() || null,
        admin_password: values.adminPassword?.trim() || null,
        plan: values.plan,
        currency: values.currency,
        monthly_price: values.monthlyPrice,
        user_limit: values.userLimit,
        status: values.status,
        trial_end_date: values.status === "trial" ? values.trialEndDate || null : null,
      })
      toast.success(superAdminText(language, "tenants.new.createdToast"))
      router.push("/super-admin/tenants")
    } catch (err) {
      const parsed = fromThrown(err, superAdminText(language, "common.saveFailed"))
      const message =
        superAdminErrorText(language, parsed, superAdminText(language, "common.saveFailed")) ??
        parsed.message
      const targetField = parsed.code ? SERVER_ERROR_FIELD_MAP[parsed.code] : undefined
      if (targetField) {
        setError(targetField, { type: "server", message })
        setFocus(targetField)
      }
      setSubmitError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputClass =
    "h-10 bg-background border-border focus:ring-1 focus:ring-primary focus:border-primary transition-all rounded-md"
  const invalidInputClass =
    "border-destructive focus:border-destructive focus:ring-destructive"
  const labelClass = "text-[13px] font-semibold text-foreground"
  const errorClass = "text-[12px] text-destructive font-medium mt-1"
  const helperClass = "text-[12px] text-muted-foreground mt-1"

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={() => router.push("/super-admin/tenants")}
          aria-label={superAdminText(language, "common.cancel")}
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        </Button>
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 border border-primary/15 shrink-0">
          <Building2 className="w-5 h-5 text-primary" />
        </div>
        <div className="text-start">
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "tenants.new.title")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {superAdminText(language, "tenants.new.subtitle")}
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="flex-1 overflow-y-auto crm-scrollbar">
        <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl mx-auto p-6 space-y-8 text-start">
          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              {submitError}
            </div>
          )}

          {/* Company & Owner */}
          <section className="space-y-5">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "tenants.new.companyInfo")}
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="companyName" className={labelClass}>
                {superAdminText(language, "tenants.new.companyName")} <span className="text-destructive">*</span>
              </label>
              <Input
                id="companyName"
                aria-invalid={Boolean(errors.companyName)}
                {...register("companyName")}
                className={cn(inputClass, errors.companyName && invalidInputClass)}
              />
              {errors.companyName && <p className={errorClass}>{errors.companyName.message}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adminFullName" className={labelClass}>
                {superAdminText(language, "tenants.new.adminFullName")} <span className="text-destructive">*</span>
              </label>
              <Input
                id="adminFullName"
                aria-invalid={Boolean(errors.adminFullName)}
                {...register("adminFullName")}
                className={cn(inputClass, errors.adminFullName && invalidInputClass)}
              />
              {errors.adminFullName && <p className={errorClass}>{errors.adminFullName.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="adminEmail" className={labelClass}>
                  {superAdminText(language, "tenants.new.adminEmail")} <span className="text-destructive">*</span>
                </label>
                <Input
                  id="adminEmail"
                  type="email"
                  dir="ltr"
                  aria-invalid={Boolean(errors.adminEmail)}
                  {...register("adminEmail")}
                  className={cn(inputClass, errors.adminEmail && invalidInputClass)}
                />
                {errors.adminEmail && <p className={errorClass}>{errors.adminEmail.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adminPhone" className={labelClass}>
                  {superAdminText(language, "tenants.new.adminPhone")}
                </label>
                <Input
                  id="adminPhone"
                  dir="ltr"
                  aria-invalid={Boolean(errors.adminPhone)}
                  {...register("adminPhone")}
                  className={cn(inputClass, errors.adminPhone && invalidInputClass)}
                />
                <p className={helperClass}>{superAdminText(language, "common.optional")}</p>
                {errors.adminPhone && <p className={errorClass}>{errors.adminPhone.message}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adminPassword" className={labelClass}>
                {superAdminText(language, "tenants.new.adminPassword")}
              </label>
              <div className="relative" dir="ltr">
                <Input
                  id="adminPassword"
                  type={showPassword ? "text" : "password"}
                  dir="ltr"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.adminPassword)}
                  {...register("adminPassword")}
                  className={cn(
                    inputClass,
                    "pe-36 font-mono text-[13px]",
                    errors.adminPassword && invalidInputClass
                  )}
                />
                <div className="absolute inset-y-0 end-1.5 flex items-center gap-1">
                  {watchedValues.adminPassword && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(watchedValues.adminPassword ?? "")
                          setCopiedPassword(true)
                          toast.success(superAdminText(language, "tenants.new.passwordCopied"))
                          window.setTimeout(() => setCopiedPassword(false), 2000)
                        } catch {
                          toast.error(superAdminText(language, "common.saveFailed"))
                        }
                      }}
                      title={superAdminText(language, "tenants.new.copyPassword")}
                      aria-label={superAdminText(language, "tenants.new.copyPassword")}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                    >
                      {copiedPassword ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    title={superAdminText(
                      language,
                      showPassword ? "tenants.new.hidePassword" : "tenants.new.showPassword"
                    )}
                    aria-label={superAdminText(
                      language,
                      showPassword ? "tenants.new.hidePassword" : "tenants.new.showPassword"
                    )}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const generated = generateStrongPassword(16)
                      setValue("adminPassword", generated, { shouldValidate: true, shouldDirty: true })
                      setShowPassword(true)
                      try {
                        await navigator.clipboard.writeText(generated)
                        setCopiedPassword(true)
                        toast.success(superAdminText(language, "tenants.new.passwordGeneratedAndCopied"))
                        window.setTimeout(() => setCopiedPassword(false), 2000)
                      } catch {
                        setCopiedPassword(false)
                      }
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-muted/60 px-2 text-[11px] font-semibold text-foreground hover:bg-accent transition-colors"
                  >
                    <Wand2 className="h-3 w-3 text-primary" />
                    <span>{superAdminText(language, "tenants.new.generatePassword")}</span>
                  </button>
                </div>
              </div>
              <p className={helperClass}>
                {superAdminText(language, "tenants.new.adminPasswordHintExistingEmail")}
              </p>
              {errors.adminPassword && <p className={errorClass}>{errors.adminPassword.message}</p>}
            </div>
          </section>

          {/* Plan & Limits */}
          <section className="space-y-5">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "tenants.new.planLimits")}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>
                  {superAdminText(language, "tenants.new.plan")} <span className="text-destructive">*</span>
                </label>
                <Select dir={dir} value={watchedValues.plan} onValueChange={(v) => handlePlanChange(v as TenantPlan)}>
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
                  value={watchedValues.currency}
                  onValueChange={(v) => handleCurrencyChange(v as BillingCurrency)}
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
                  aria-invalid={Boolean(errors.monthlyPrice)}
                  {...register("monthlyPrice", { valueAsNumber: true })}
                  className={cn(inputClass, "tabular-nums", errors.monthlyPrice && invalidInputClass)}
                />
                {errors.monthlyPrice && <p className={errorClass}>{errors.monthlyPrice.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="userLimit" className={labelClass}>
                  {superAdminText(language, "tenants.new.userLimit")} <span className="text-destructive">*</span>
                </label>
                <Input
                  id="userLimit"
                  type="number"
                  min={1}
                  max={100000}
                  dir="ltr"
                  aria-invalid={Boolean(errors.userLimit)}
                  {...register("userLimit", { valueAsNumber: true })}
                  className={cn(inputClass, "tabular-nums", errors.userLimit && invalidInputClass)}
                />
                <p className={helperClass}>{superAdminText(language, "tenants.new.userLimitHint")}</p>
                {errors.userLimit && <p className={errorClass}>{errors.userLimit.message}</p>}
              </div>
            </div>
          </section>

          {/* Status */}
          <section className="space-y-5">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "tenants.new.accountStatus")}
            </h2>

            <div className="space-y-1.5">
              <label className={labelClass}>
                {superAdminText(language, "tenants.new.status")} <span className="text-destructive">*</span>
              </label>
              <Select
                dir={dir}
                value={watchedStatus}
                onValueChange={(v) => {
                  setValue("status", v as "active" | "trial", { shouldValidate: true })
                  if (v === "active") setValue("trialEndDate", "")
                }}
              >
                <SelectTrigger className="w-full h-10 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  <SelectItem value="active">{superAdminText(language, "tenants.status.active")}</SelectItem>
                  <SelectItem value="trial">{superAdminText(language, "tenants.status.trial")}</SelectItem>
                </SelectContent>
              </Select>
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
          </section>

          {/* Summary */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "tenants.new.summary")}
            </h2>
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{superAdminText(language, "tenants.col.company")}</span>
                <span className="font-medium text-foreground">{watchedValues.companyName || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{superAdminText(language, "tenants.col.plan")}</span>
                <span className="font-medium text-foreground">
                  {saPlanLabel(language, watchedValues.plan)} —{" "}
                  <span className="tabular-nums">
                    {formatSaCurrency(language, watchedValues.monthlyPrice || 0, watchedValues.currency)}
                  </span>
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{superAdminText(language, "tenants.new.userLimit")}</span>
                <span className="font-medium text-foreground tabular-nums">{watchedValues.userLimit || "—"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{superAdminText(language, "tenants.col.status")}</span>
                <span className="font-medium text-foreground">
                  {saTenantStatusLabel(language, watchedValues.status)}
                </span>
              </div>
              {watchedValues.status === "trial" && watchedValues.trialEndDate && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{superAdminText(language, "tenants.new.trialEndDate")}</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatSaDate(language, watchedValues.trialEndDate)}
                  </span>
                </div>
              )}
            </div>
          </section>

          <div className="flex items-center gap-3 pb-6">
            <Button type="submit" disabled={isSubmitting} className="h-9 px-6 font-semibold">
              {isSubmitting
                ? superAdminText(language, "common.creating")
                : superAdminText(language, "tenants.new.submitCreate")}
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
