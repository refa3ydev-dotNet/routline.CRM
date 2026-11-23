"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { useAuth } from "@/hooks/use-auth"
import { useRouter } from "next/navigation"
import {
  LogOut,
  Phone,
  MessageSquare,
  MessageCircle,
  HelpCircle,
} from "lucide-react"
import { THEMES, applyColorTheme, type ThemeId } from "@/components/ThemeProvider"
import { FeedbackDialog } from "@/components/FeedbackDialog"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { applicationText } from "@/lib/application-i18n"

interface ProfileSliderProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ProfileSlider({ open, onOpenChange }: ProfileSliderProps) {
  const { language, dir } = useSettingsLanguage()
  const text = (value: string) => applicationText(language, value)
  const { user, signOut } = useAuth()
  const router = useRouter()
  const [colorTheme, setColorTheme] = React.useState<string>(() => {
    if (typeof window === "undefined") return "rootline"
    return localStorage.getItem("app-color-theme") || "rootline"
  })
  const [feedbackOpen, setFeedbackOpen] = React.useState(false)

  const userName = user?.firstName
    ? `${user.firstName} ${user.lastName || ""}`.trim()
    : text("User")
  const userEmail = user?.email || "user@example.com"
  const userInitials = userName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <>
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        lang={language}
        dir={dir}
        aria-describedby={undefined}
        showCloseButton={false}
        overlayClassName="bg-transparent"
        className="p-0 gap-0 bg-card overflow-y-auto text-start"
        style={{ width: "340px", maxWidth: "calc(100vw - 24px)" }}
      >
        <SheetTitle className="sr-only">{text("My Profile")}</SheetTitle>
        {/* Header */}
        <div className="relative bg-gradient-to-b from-primary/10 to-card px-5 pt-5 pb-4">
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-3 end-3 h-7 w-7 text-muted-foreground hover:text-foreground"
            aria-label={text("Close")}
            onClick={() => onOpenChange(false)}
          >
            ✕
          </Button>

          <div className="flex items-start gap-3 pe-6">
            <Avatar className="h-14 w-14 shrink-0 border-2 border-primary/20">
              <AvatarImage src={user?.avatarUrl} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                {userInitials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 pt-0.5">
              <h2 className="font-semibold text-foreground truncate"><bdi>{userName}</bdi></h2>
              <p className="text-xs text-muted-foreground truncate"><bdi dir="ltr">{userEmail}</bdi></p>
              {user?.profileId && (
                <p className="text-xs text-muted-foreground mt-0.5 break-all"><bdi dir="ltr">{user.profileId}</bdi></p>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 pb-5 space-y-3">
          {/* Buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => {}}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-2 py-3 text-sm font-medium whitespace-nowrap text-primary hover:bg-primary/10 transition-colors"
            >
              <span>{text("My Profile")}</span>
            </button>
            <button
              onClick={() => signOut()}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-2 py-3 text-sm font-medium whitespace-nowrap text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0 rtl:rotate-180" />
              <span>{text("Sign Out")}</span>
            </button>
          </div>

          {/* Help */}
          <div className="rounded-xl border border-border bg-background p-3 space-y-3">
            <div className="space-y-1">
              <span className="text-xs text-primary font-medium">{text("Need Help?")}</span>
              <p className="text-[11px] text-muted-foreground">
                {text("For more info, check FAQs or browse articles")}
              </p>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2 [&>button]:min-w-0 [&>button]:whitespace-nowrap [&>button>svg]:shrink-0">
              <button
                onClick={() => router.push("/contact")}
                className="flex items-center gap-1.5 text-sm text-foreground hover:text-primary transition-colors p-1"
              >
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span>{text("Contact Us")}</span>
              </button>
              <button
                onClick={() => { onOpenChange(false); setFeedbackOpen(true) }}
                className="flex items-center gap-1.5 text-sm text-foreground hover:text-primary transition-colors p-1"
              >
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                <span>{text("Send Feedback")}</span>
              </button>
              <button className="flex items-center gap-1.5 text-sm text-foreground hover:text-primary transition-colors p-1">
                <MessageCircle className="h-4 w-4 text-muted-foreground" />
                <span>{text("Live Chat")}</span>
              </button>
              <button
                onClick={() => router.push("/about")}
                className="flex items-center gap-1.5 text-sm text-foreground hover:text-primary transition-colors p-1"
              >
                <HelpCircle className="h-4 w-4 text-muted-foreground" />
                <span>{text("About Us")}</span>
              </button>
            </div>
          </div>

          {/* Color Theme */}
          <div className="rounded-xl border border-border bg-background p-4 space-y-3">
            <span className="text-xs text-primary font-medium">{text("Color")}</span>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(1.75rem,1fr))] gap-1.5 justify-items-center">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setColorTheme(t.id)
                    applyColorTheme(t.id as ThemeId)
                  }}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 transition-all shrink-0",
                    colorTheme === t.id
                      ? "border-foreground scale-110"
                      : "border-transparent hover:scale-105"
                  )}
                  style={{ backgroundColor: `hsl(${t.color})` }}
                  title={text(t.name)}
                  aria-label={text(t.name)}
                  aria-pressed={colorTheme === t.id}
                />
              ))}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </>
  )
}
