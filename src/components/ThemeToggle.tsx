'use client'

import * as React from 'react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import { VisuallyHidden } from '@/components/ui/dialog'

import { cn } from '@/lib/utils'

export function ThemeToggle({
  className,
  ariaLabel = 'Toggle theme',
}: {
  className?: string
  ariaLabel?: string
}) {
  const { theme, setTheme } = useTheme()
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn("text-white/70 hover:text-white hover:bg-black/20", className)}
      onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
    >
      <Sun className="h-4 w-4 text-amber-500 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <VisuallyHidden>{ariaLabel}</VisuallyHidden>
    </Button>
  )
}
