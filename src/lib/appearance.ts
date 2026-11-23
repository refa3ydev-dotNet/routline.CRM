import type { AppearanceSettings } from '@/services/appearance'

export const APPEARANCE_DEFAULTS: AppearanceSettings = {
  mode: 'light',
  color: 'rootline',
  chart_colors: ['blue', 'emerald', 'violet', 'amber', 'rose'],
  radius: 'medium',
}

// Paths where the landing page owns its own look; ThemeInitializer keeps data-theme="none" there.
const THEME_EXEMPT_PATHS = ['/', '/login', '/register', '/sign-in', '/sign-up', '/forgot-password', '/reset-password', '/auth-callback']

/**
 * Applies server-saved appearance settings to the document and refreshes the
 * localStorage boot cache that ThemeInitializer reads on the next page load.
 * Mode is applied by the caller through next-themes (setTheme); style, base
 * color, and fonts are fixed client-side defaults for now.
 */
export function applyAppearance(settings: AppearanceSettings) {
  const [chart1, chart2, chart3, chart4, chart5] = settings.chart_colors
  const el = document.documentElement
  el.setAttribute('data-style', 'nova')
  el.setAttribute('data-base', 'taupe')
  el.setAttribute('data-chart-1', chart1)
  el.setAttribute('data-chart-2', chart2)
  el.setAttribute('data-chart-3', chart3)
  el.setAttribute('data-chart-4', chart4)
  el.setAttribute('data-chart-5', chart5)
  el.setAttribute('data-radius', settings.radius)
  el.setAttribute('data-heading-font', 'inter')
  el.setAttribute('data-body-font', 'inter')

  const exempt = THEME_EXEMPT_PATHS.includes(window.location.pathname)
  localStorage.setItem('app-color-theme', settings.color)
  if (!exempt) el.setAttribute('data-theme', settings.color)

  localStorage.setItem('app-appearance', JSON.stringify({
    style: 'nova', baseColor: 'taupe',
    chartColor1: chart1, chartColor2: chart2, chartColor3: chart3,
    chartColor4: chart4, chartColor5: chart5,
    radius: settings.radius, headingFont: 'inter', bodyFont: 'inter',
  }))
}
