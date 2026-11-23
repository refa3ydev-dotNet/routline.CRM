"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { THEMES, type ThemeId, applyColorTheme } from "@/components/ThemeProvider"
import { Sun, Moon, Monitor, Palette } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { isMockMode } from "@/lib/api-mode"
import { appearanceService, type AppearanceSettings } from "@/services/appearance"
import { applyAppearance } from "@/lib/appearance"
import { CHART_COLORS, RADII, THEME_COLOR_MAP, type Style, type BaseColor, type ChartColor, type Radius } from "./theme-switcher-constants"
import { DropdownMenu, DropdownMenuButton, DropdownMenuPanel, DropdownItem, SettingCard, ModeButton } from "./theme-switcher-ui"
import { ChartColorSetting } from "./ChartColorSetting"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { settingsFill, type SettingsKey } from "@/lib/settings-i18n"

function applyAttributes(values: {
  style?: Style
  baseColor?: BaseColor
  chartColor1?: ChartColor
  chartColor2?: ChartColor
  chartColor3?: ChartColor
  chartColor4?: ChartColor
  chartColor5?: ChartColor
  radius?: Radius
}, fallbacks: { style: Style; baseColor: BaseColor; chartColor1: ChartColor; chartColor2: ChartColor; chartColor3: ChartColor; chartColor4: ChartColor; chartColor5: ChartColor; radius: Radius }) {
  const el = document.documentElement
  if (values.style)        el.setAttribute("data-style", values.style)
  if (values.baseColor)    el.setAttribute("data-base", values.baseColor)
  if (values.chartColor1)  el.setAttribute("data-chart-1", values.chartColor1)
  if (values.chartColor2)  el.setAttribute("data-chart-2", values.chartColor2)
  if (values.chartColor3)  el.setAttribute("data-chart-3", values.chartColor3)
  if (values.chartColor4)  el.setAttribute("data-chart-4", values.chartColor4)
  if (values.chartColor5)  el.setAttribute("data-chart-5", values.chartColor5)
  if (values.radius)       el.setAttribute("data-radius", values.radius)
  el.setAttribute("data-heading-font", "inter")
  el.setAttribute("data-body-font", "inter")

  localStorage.setItem("app-appearance", JSON.stringify({
    style: values.style || fallbacks.style,
    baseColor: values.baseColor || fallbacks.baseColor,
    chartColor1: values.chartColor1 || fallbacks.chartColor1,
    chartColor2: values.chartColor2 || fallbacks.chartColor2,
    chartColor3: values.chartColor3 || fallbacks.chartColor3,
    chartColor4: values.chartColor4 || fallbacks.chartColor4,
    chartColor5: values.chartColor5 || fallbacks.chartColor5,
    radius: values.radius || fallbacks.radius,
    headingFont: "inter",
    bodyFont: "inter",
  }))
}

const getThemeName = (name: string) => name

// Radius presets are persisted by id, so the label is resolved at render time instead.
const RADIUS_KEYS: Record<Radius, SettingsKey> = {
  none: 'appearance.radius.none',
  small: 'appearance.radius.small',
  medium: 'appearance.radius.medium',
  large: 'appearance.radius.large',
}

function readAppearance() {
  if (typeof window === 'undefined') return null
  try {
    const saved = localStorage.getItem("app-appearance")
    return saved ? JSON.parse(saved) : null
  } catch { return null }
}

// The bundle fields a user can change before the server copy is known.
type AppearanceField = 'mode' | 'color' | 'radius' | 'chart1' | 'chart2' | 'chart3' | 'chart4' | 'chart5'

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()
  const { t, dir } = useSettingsLanguage()
  const setThemeRef = React.useRef(setTheme)
  React.useEffect(() => { setThemeRef.current = setTheme }, [setTheme])
  const [colorThemeState, setColorThemeState] = React.useState<string>(() => {
    if (typeof window === 'undefined') return 'rootline'
    return localStorage.getItem('app-color-theme') || 'rootline'
  })
  const [mounted, setMounted] = React.useState(false)
  const [style, setStyle] = React.useState<Style>(() => readAppearance()?.style ?? "nova")
  const [baseColor, setBaseColor] = React.useState<BaseColor>(() => readAppearance()?.baseColor ?? "taupe")
  const [chartColor1, setChartColor1] = React.useState<ChartColor>(() => readAppearance()?.chartColor1 ?? "blue")
  const [chartColor2, setChartColor2] = React.useState<ChartColor>(() => readAppearance()?.chartColor2 ?? "emerald")
  const [chartColor3, setChartColor3] = React.useState<ChartColor>(() => readAppearance()?.chartColor3 ?? "violet")
  const [chartColor4, setChartColor4] = React.useState<ChartColor>(() => readAppearance()?.chartColor4 ?? "amber")
  const [chartColor5, setChartColor5] = React.useState<ChartColor>(() => readAppearance()?.chartColor5 ?? "rose")
  const [radius, setRadius] = React.useState<Radius>(() => readAppearance()?.radius ?? "medium")
  const [isDarkMode, setIsDarkMode] = React.useState(false)
  const [themeDropdownOpen, setThemeDropdownOpen] = React.useState(false)
  const [radiusDropdownOpen, setRadiusDropdownOpen] = React.useState(false)
  const lastSavedRef = React.useRef<string | null>(null)
  // The fields the user actually changed, with the value they chose for each. The PUT replaces the whole
  // bundle, so after a failed read only these keep their local value and every other field comes from
  // the server instead of the localStorage bootstrap cache.
  const editedRef = React.useRef<Map<AppearanceField, string>>(new Map())
  // Confirmed server baseline. Nothing is written back before a GET has really succeeded.
  const serverBaselineRef = React.useRef<string | null>(null)
  // Mode the merge handed to next-themes but that has not reached the provider's render yet.
  const pendingModeRef = React.useRef<AppearanceSettings['mode'] | null>(null)
  const [serverLoad, setServerLoad] = React.useState<'loading' | 'ready' | 'failed'>(isMockMode ? 'ready' : 'loading')
  const [retryKey, setRetryKey] = React.useState(0)

  React.useEffect(() => {
    setMounted(true)
    document.documentElement.setAttribute('data-theme', colorThemeState)

    const defaults = { style: "nova" as Style, baseColor: "taupe" as BaseColor, chartColor1: "blue" as ChartColor, chartColor2: "emerald" as ChartColor, chartColor3: "violet" as ChartColor, chartColor4: "amber" as ChartColor, chartColor5: "rose" as ChartColor, radius: "medium" as Radius }
    const values = { style, baseColor, chartColor1, chartColor2, chartColor3, chartColor4, chartColor5, radius }
    applyAttributes(values, defaults)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load the saved appearance from the API; the localStorage cache above stays
  // authoritative until the saved settings arrive so the theme never flashes.
  React.useEffect(() => {
    if (!mounted || isMockMode) return
    let cancelled = false
    appearanceService.get()
      .then((saved) => {
        if (cancelled) return
        const baseline = JSON.stringify({
          mode: saved.mode, color: saved.color,
          chart_colors: saved.chart_colors, radius: saved.radius,
        } satisfies AppearanceSettings)
        serverBaselineRef.current = baseline
        // Merge field by field: a draft the user changed while the server copy was unknown wins, and
        // every field they never touched takes the stored value. Keeping the whole local bundle here
        // would rewrite chart colors and radius that the user did not edit.
        const edited = editedRef.current
        const [c1, c2, c3, c4, c5] = saved.chart_colors
        const merged: AppearanceSettings = {
          mode: (edited.get('mode') ?? saved.mode) as AppearanceSettings['mode'],
          color: edited.get('color') ?? saved.color,
          chart_colors: [
            (edited.get('chart1') ?? c1) as ChartColor,
            (edited.get('chart2') ?? c2) as ChartColor,
            (edited.get('chart3') ?? c3) as ChartColor,
            (edited.get('chart4') ?? c4) as ChartColor,
            (edited.get('chart5') ?? c5) as ChartColor,
          ],
          radius: (edited.get('radius') ?? saved.radius) as Radius,
        }
        setStyle("nova")
        setBaseColor("taupe")
        setChartColor1(merged.chart_colors[0] as ChartColor)
        setChartColor2(merged.chart_colors[1] as ChartColor)
        setChartColor3(merged.chart_colors[2] as ChartColor)
        setChartColor4(merged.chart_colors[3] as ChartColor)
        setChartColor5(merged.chart_colors[4] as ChartColor)
        setRadius(merged.radius as Radius)
        setColorThemeState(merged.color)
        setThemeRef.current(merged.mode)
        setIsDarkMode(merged.mode === "dark" || (merged.mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches))
        applyAppearance(merged)
        // The served mode reaches next-themes in a later render; the save effect waits for it.
        pendingModeRef.current = edited.has('mode') ? null : merged.mode
        // With no draft the merged bundle is the stored one, so nothing may be written back.
        if (edited.size === 0) lastSavedRef.current = baseline
        setServerLoad('ready')
      })
      .catch((err) => {
        if (cancelled) return
        // No baseline: the save effect stays blocked and shows Retry instead of writing local values
        // over settings that were never read.
        serverBaselineRef.current = null
        setServerLoad('failed')
        toast.error(err instanceof Error ? err.message : t('appearance.loadErrorToast'))
      })
    return () => { cancelled = true }
  }, [mounted, retryKey, t])

  // Persist changes to the server a moment after the last edit settles.
  React.useEffect(() => {
    if (!mounted || isMockMode) return
    const payload: AppearanceSettings = {
      mode: (theme as AppearanceSettings['mode']) || 'system',
      color: colorThemeState,
      chart_colors: [chartColor1, chartColor2, chartColor3, chartColor4, chartColor5],
      radius,
    }
    const serialized = JSON.stringify(payload)
    // Only a deliberate edit is persisted, and only against a baseline the server confirmed.
    if (editedRef.current.size === 0 || serverBaselineRef.current === null || serialized === lastSavedRef.current) return
    // next-themes applies a served mode in a later render; saving before it lands would write the
    // pre-merge mode over a field the user never edited. The sync effect below disarms the wait as
    // soon as that mode arrives, and an explicit choice disarms it too, so this never sticks.
    if (pendingModeRef.current !== null) {
      if (payload.mode !== pendingModeRef.current) return
      pendingModeRef.current = null
    }
    const timer = setTimeout(() => {
      lastSavedRef.current = serialized
      appearanceService.update(payload).catch((err) => {
        lastSavedRef.current = null
        toast.error(err instanceof Error ? err.message : t('appearance.saveErrorToast'))
      })
    }, 600)
    return () => clearTimeout(timer)
  }, [mounted, serverLoad, theme, colorThemeState, chartColor1, chartColor2, chartColor3, chartColor4, chartColor5, radius, t])

  // Sync isDarkMode when theme changes from external source (e.g., navbar ThemeToggle)
  React.useEffect(() => {
    if (!mounted) return
    // The served mode has reached the provider, so the pending wait is over. Without this the guard
    // in the save effect would stay armed on the clean path, where no write is due and nothing clears it.
    if (pendingModeRef.current !== null && theme === pendingModeRef.current) pendingModeRef.current = null
    const shouldBeDark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
    setIsDarkMode(shouldBeDark)
  }, [theme, mounted])

  if (!mounted) return null

  const currentTheme = colorThemeState as ThemeId
  const isDark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
  const currentThemeName = THEMES.find(t => t.id === currentTheme)?.name || currentTheme

  function handleChartColor1(v: ChartColor) { editedRef.current.set('chart1', v); setChartColor1(v); applyAttributes({ chartColor1: v }, { style, baseColor, chartColor1: v, chartColor2, chartColor3, chartColor4, chartColor5, radius }) }
  function handleChartColor2(v: ChartColor) { editedRef.current.set('chart2', v); setChartColor2(v); applyAttributes({ chartColor2: v }, { style, baseColor, chartColor1, chartColor2: v, chartColor3, chartColor4, chartColor5, radius }) }
  function handleChartColor3(v: ChartColor) { editedRef.current.set('chart3', v); setChartColor3(v); applyAttributes({ chartColor3: v }, { style, baseColor, chartColor1, chartColor2, chartColor3: v, chartColor4, chartColor5, radius }) }
  function handleChartColor4(v: ChartColor) { editedRef.current.set('chart4', v); setChartColor4(v); applyAttributes({ chartColor4: v }, { style, baseColor, chartColor1, chartColor2, chartColor3, chartColor4: v, chartColor5, radius }) }
  function handleChartColor5(v: ChartColor) { editedRef.current.set('chart5', v); setChartColor5(v); applyAttributes({ chartColor5: v }, { style, baseColor, chartColor1, chartColor2, chartColor3, chartColor4, chartColor5: v, radius }) }
  function handleRadius(v: Radius) { editedRef.current.set('radius', v); setRadius(v); applyAttributes({ radius: v }, { style, baseColor, chartColor1, chartColor2, chartColor3, chartColor4, chartColor5, radius: v }) }

  return (
    <div className="rounded-xl border border-border bg-card">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Palette className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">{t('appearance.title')}</h3>
      </div>

      <div className="p-3 space-y-3 relative">

        {serverLoad === 'failed' && (
          <div role="alert" className="space-y-1.5 rounded-lg border border-status-danger/20 bg-status-danger/10 p-2.5">
            <p className="text-[11px] font-semibold text-foreground">
              {t('appearance.loadFailed')}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t('appearance.loadFailedHint')}
            </p>
            <button
              type="button"
              onClick={() => { setServerLoad('loading'); setRetryKey((key) => key + 1) }}
              className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
            >
              {t('common.retry')}
            </button>
          </div>
        )}

        {/* ── 1. MODE — always first ── */}
        <div>
          <h3 className="text-[11px] text-muted-foreground mb-1.5">{t('appearance.mode')}</h3>
          <div className="grid grid-cols-3 gap-1.5">
            <ModeButton
              icon={<Sun className="h-4 w-4 text-amber-500" />}
              label={t('appearance.light')}
              active={theme !== "system" && !isDark}
              onClick={() => {
                editedRef.current.set('mode', 'light')
                // An explicit choice replaces whatever mode the server handed over, so stop waiting.
                pendingModeRef.current = null
                setTheme("light")
                setIsDarkMode(false)
              }}
            />
            <ModeButton
              icon={<Moon className="h-4 w-4" />}
              label={t('appearance.dark')}
              active={theme !== "system" && isDark}
              onClick={() => {
                editedRef.current.set('mode', 'dark')
                // An explicit choice replaces whatever mode the server handed over, so stop waiting.
                pendingModeRef.current = null
                setTheme("dark")
                setIsDarkMode(true)
              }}
            />
            <ModeButton
              icon={<Monitor className="h-4 w-4" />}
              label={t('appearance.system')}
              active={theme === "system"}
              onClick={() => {
                editedRef.current.set('mode', 'system')
                // An explicit choice replaces whatever mode the server handed over, so stop waiting.
                pendingModeRef.current = null
                setTheme("system")
                setIsDarkMode(window.matchMedia("(prefers-color-scheme: dark)").matches)
              }}
            />
          </div>
        </div>

        {/* ── 2. THEME — Color swatch grid ── */}
        <div>
          <DropdownMenu open={themeDropdownOpen} onOpenChange={setThemeDropdownOpen} dir={dir}>
            <DropdownMenuButton asChild>
              <div>
                <SettingCard
                  label={t('appearance.color')}
                  value={getThemeName(currentThemeName)}
                  icon={
                    <span
                      className="h-6 w-6 rounded-full"
                      style={{ backgroundColor: THEME_COLOR_MAP[currentTheme] || "hsl(190 82% 36%)" }}
                    />
                  }
                  onClick={() => setThemeDropdownOpen(v => !v)}
                />
              </div>
            </DropdownMenuButton>
            <DropdownMenuPanel className="w-[--radix-dropdown-menu-trigger-width] min-w-0 p-3">
              <div className="grid grid-cols-11 gap-2 justify-items-center">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={t.name}
                    onClick={() => {
                      editedRef.current.set('color', t.id)
                      applyColorTheme(t.id)
                      setColorThemeState(t.id)
                      setThemeDropdownOpen(false)
                    }}
                    className={cn(
                      "h-7 w-7 rounded-full shrink-0 transition-all hover:scale-110",
                      currentTheme === t.id ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""
                    )}
                    style={{ backgroundColor: `hsl(${t.color})` }}
                  />
                ))}
              </div>
            </DropdownMenuPanel>
          </DropdownMenu>
        </div>

        {/* ── 4. CHART COLOR 1 (Primary) ── */}
        <ChartColorSetting label={settingsFill(t('appearance.chartColor'), { index: '1' })} value={chartColor1} onSelect={handleChartColor1} />

        {/* ── 5. CHART COLOR 2 (Accent) ── */}
        <ChartColorSetting label={settingsFill(t('appearance.chartColor'), { index: '2' })} value={chartColor2} onSelect={handleChartColor2} />

        {/* ── 6. CHART COLOR 3 ── */}
        <ChartColorSetting label={settingsFill(t('appearance.chartColor'), { index: '3' })} value={chartColor3} onSelect={handleChartColor3} />

        {/* ── 7. CHART COLOR 4 ── */}
        <ChartColorSetting label={settingsFill(t('appearance.chartColor'), { index: '4' })} value={chartColor4} onSelect={handleChartColor4} />

        {/* ── 8. CHART COLOR 5 ── */}
        <ChartColorSetting label={settingsFill(t('appearance.chartColor'), { index: '5' })} value={chartColor5} onSelect={handleChartColor5} />

        {/* ── Separator ── */}
        <div className="border-t border-border" />

        {/* ── 6. RADIUS ── */}
        <div>
          <DropdownMenu open={radiusDropdownOpen} onOpenChange={setRadiusDropdownOpen} dir={dir}>
            <DropdownMenuButton asChild>
              <div>
                <SettingCard
                  label={t('appearance.radius')}
                  value={t(RADIUS_KEYS[radius])}
                  icon={
                    <div className="flex items-center justify-center h-6 w-6">
                      <div
                        className="h-4 w-4 border-2 border-foreground"
                        style={{ borderRadius: radius === "none" ? "0" : radius === "small" ? "2px" : radius === "medium" ? "4px" : "6px" }}
                      />
                    </div>
                  }
                  onClick={() => setRadiusDropdownOpen(v => !v)}
                />
              </div>
            </DropdownMenuButton>
            <DropdownMenuPanel>
              {RADII.map((r) => (
                <DropdownItem
                  key={r}
                  active={radius === r}
                  onClick={() => { handleRadius(r); setRadiusDropdownOpen(false) }}
                >
                  <div
                    className="h-4 w-4 border-2 border-current shrink-0"
                    style={{ borderRadius: r === "none" ? "0" : r === "small" ? "2px" : r === "medium" ? "4px" : "6px" }}
                  />
                  <span className="capitalize">{t(RADIUS_KEYS[r])}</span>
                </DropdownItem>
              ))}
            </DropdownMenuPanel>
          </DropdownMenu>
        </div>

        {/* ── Separator ── */}
        <div className="border-t border-border" />

        {/* ── 7. RESET BUTTON — always last ── */}
        <button
          type="button"
          onClick={() => {
            const defaults = { style: "nova" as Style, baseColor: "taupe" as BaseColor, chartColor1: "blue" as ChartColor, chartColor2: "emerald" as ChartColor, chartColor3: "violet" as ChartColor, chartColor4: "amber" as ChartColor, chartColor5: "rose" as ChartColor, radius: "medium" as Radius }
            // Reset deliberately overwrites every field, so all of them count as drafts.
            editedRef.current.set('mode', 'light')
            editedRef.current.set('color', 'rootline')
            editedRef.current.set('chart1', defaults.chartColor1)
            editedRef.current.set('chart2', defaults.chartColor2)
            editedRef.current.set('chart3', defaults.chartColor3)
            editedRef.current.set('chart4', defaults.chartColor4)
            editedRef.current.set('chart5', defaults.chartColor5)
            editedRef.current.set('radius', defaults.radius)
            setStyle(defaults.style)
            setBaseColor(defaults.baseColor)
            setChartColor1(defaults.chartColor1)
            setChartColor2(defaults.chartColor2)
            setChartColor3(defaults.chartColor3)
            setChartColor4(defaults.chartColor4)
            setChartColor5(defaults.chartColor5)
            setRadius(defaults.radius)
            applyColorTheme("rootline")
            setColorThemeState("rootline")
            pendingModeRef.current = null
            setTheme("light")
            applyAttributes(defaults, defaults)
            setIsDarkMode(false)
          }}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {t('appearance.reset')}
        </button>
      </div>
    </div>
  )
}
