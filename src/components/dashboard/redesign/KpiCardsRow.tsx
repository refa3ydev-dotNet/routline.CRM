"use client"

import * as React from "react"
import { Users, Handshake, CheckSquare, Headset, Phone } from "lucide-react"

import { applicationText } from "@/lib/application-i18n"
import { KpiCard, KpiCardSkeleton } from "./KpiCard"
import type { DashboardData } from "./useDashboardData"

export function KpiCardsRowSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      {Array.from({ length: 5 }).map((_, i) => (
        <KpiCardSkeleton key={i} />
      ))}
    </div>
  )
}

export function KpiCardsRow({
  data,
  language = "en",
  dir = "ltr",
}: {
  data: DashboardData
  language?: string
  dir?: "ltr" | "rtl"
}) {
  const contactsAndCompaniesForbidden =
    data.contactsState === "forbidden" && data.companiesState === "forbidden"
  const contactsOrCompaniesHref =
    data.contactsState === "ready" ? "/contacts" : "/companies"
  const contactsOrCompaniesTotal =
    (data.contactsState === "ready" ? data.totalContacts : 0) +
    (data.companiesState === "ready" ? data.totalCompanies : 0)

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      <KpiCard
        icon={Users}
        accent="blue"
        title={applicationText(language, "Contacts & Companies")}
        total={contactsOrCompaniesTotal}
        trend={data.contactsState === "ready" ? data.contactsTrend : null}
        rows={data.contactRows}
        forbidden={contactsAndCompaniesForbidden}
        viewAllHref={contactsOrCompaniesHref}
        viewAllLabel={
          data.contactsState === "ready"
            ? applicationText(language, "View All Contacts")
            : applicationText(language, "Companies")
        }
        emptyTitle={applicationText(language, "No contacts yet")}
        emptyDescription={applicationText(
          language,
          "Add your first contact to see the breakdown here."
        )}
        language={language}
        dir={dir}
      />

      <KpiCard
        icon={Handshake}
        accent="emerald"
        title={applicationText(language, "Deals Pipeline")}
        total={data.totalDeals}
        trend={data.dealsTrend}
        rows={data.dealRows}
        forbidden={data.dealsState === "forbidden"}
        viewAllHref="/deals"
        viewAllLabel={applicationText(language, "View Pipeline")}
        emptyTitle={applicationText(language, "No deals yet")}
        emptyDescription={applicationText(
          language,
          "Create a deal to start building your pipeline."
        )}
        language={language}
        dir={dir}
      />

      <KpiCard
        icon={CheckSquare}
        accent="amber"
        title={applicationText(language, "Open Tasks")}
        total={data.totalOpenTasks}
        trend={data.tasksTrend}
        rows={data.taskRows}
        forbidden={data.tasksState === "forbidden"}
        tooltip={applicationText(
          language,
          "Open tasks only — every task not yet marked complete, regardless of due date. It always equals Overdue + Due Today + Upcoming, matching the two tables below."
        )}
        viewAllHref="/tasks"
        viewAllLabel={applicationText(language, "View All Tasks")}
        emptyTitle={applicationText(language, "No open tasks")}
        emptyDescription={applicationText(
          language,
          "Create a task to see the breakdown here."
        )}
        language={language}
        dir={dir}
      />

      <KpiCard
        icon={Headset}
        accent="purple"
        title={applicationText(language, "Tickets")}
        total={data.totalTickets}
        trend={data.ticketsTrend}
        rows={data.ticketRows}
        forbidden={data.ticketsState === "forbidden"}
        viewAllHref="/tickets"
        viewAllLabel={applicationText(language, "View All Tickets")}
        emptyTitle={applicationText(language, "No tickets yet")}
        emptyDescription={applicationText(
          language,
          "Tickets will appear here as they are raised."
        )}
        language={language}
        dir={dir}
      />

      <KpiCard
        icon={Phone}
        accent="indigo"
        title={applicationText(language, "Call Outcomes")}
        total={data.totalCalls}
        trend={data.callsTrend}
        rowGroups={data.callRowGroups}
        forbidden={data.callsState === "forbidden"}
        tooltip={applicationText(
          language,
          "All logged calls. Direction and Outcome are two separate readings of the same total, so each pair adds up to the full count."
        )}
        viewAllHref="/calls"
        viewAllLabel={applicationText(language, "View Call Logs")}
        emptyTitle={applicationText(language, "No calls yet")}
        emptyDescription={applicationText(
          language,
          "Log a call to see incoming and answered stats."
        )}
        language={language}
        dir={dir}
      />
    </div>
  )
}
