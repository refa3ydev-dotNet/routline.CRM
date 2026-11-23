"use client"

import * as React from "react"
import { PanelRight, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"

interface SidebarPreviewButtonProps extends CrmDisplayProps {
  onPreview: (e: React.MouseEvent) => void
  detailHref?: string
  tooltipPreview?: string
}

export function SidebarPreviewButton({
  onPreview,
  detailHref,
  tooltipPreview = "Sidebar Preview",
  language = 'en',
  dir = displayDir({ language }),
}: SidebarPreviewButtonProps) {
  const text = (value: string) => displayText({ language }, value)
  return (
    <TooltipProvider>
      <div className="flex items-center">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-blue-500 hover:text-blue-600 hover:bg-blue-500/10 shrink-0"
              onClick={onPreview}
              aria-label={text(tooltipPreview)}
            >
              <PanelRight className="h-4.5 w-4.5 text-blue-500" />
            </Button>
          </TooltipTrigger>
          <TooltipContent dir={dir}>{text(tooltipPreview)}</TooltipContent>
        </Tooltip>
        {detailHref && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-500/10 shrink-0"
                asChild
              >
                <Link href={detailHref} aria-label={text('Full Preview')} onClick={(e) => e.stopPropagation()}>
                  <ExternalLink className="h-4 w-4 text-emerald-500" />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent dir={dir}>{text('Full Preview')}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  )
}
