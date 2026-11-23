"use client"

import { useMemo } from "react"

import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import type { SettingsKey } from "@/lib/settings-i18n"

/**
 * The permission catalog ships identifiers (`contacts`, `view`, `own`) and English template text.
 * Requests and drafts keep those identifiers; only the label a reader sees goes through here.
 */

const RESOURCE_KEYS: Record<string, SettingsKey> = {
  contacts: "pset.resource.contacts",
  companies: "pset.resource.companies",
  deals: "pset.resource.deals",
  "settings.workspace": "pset.resource.workspace",
  "settings.account-defaults": "pset.resource.accountDefaults",
  "settings.properties": "pset.resource.properties",
  "settings.objects": "pset.resource.objects",
  "settings.members": "pset.resource.members",
  "settings.teams": "pset.resource.teams",
  "settings.audit": "pset.resource.audit",
  "settings.permission-sets": "pset.resource.permissionSets",
  tasks: "pset.resource.tasks",
  notes: "pset.resource.notes",
  documents: "pset.resource.documents",
  reports: "pset.resource.reports",
  exports: "pset.resource.exports",
}

const ACTION_KEYS: Record<string, SettingsKey> = {
  view: "pset.action.view",
  create: "pset.action.create",
  edit: "pset.action.edit",
  delete: "pset.action.delete",
  merge: "pset.action.merge",
  manage: "pset.action.manage",
  use: "pset.action.use",
  share_views: "pset.action.shareViews",
}

const SCOPE_KEYS: Record<string, SettingsKey> = {
  none: "pset.scope.none",
  own: "pset.scope.own",
  team: "pset.scope.team",
  all: "pset.scope.all",
}

const GROUP_KEYS: Record<string, SettingsKey> = {
  crm: "pset.group.crm",
  settings: "pset.group.settings",
  locked: "pset.group.locked",
}

// A reason the catalog wrote in English, keyed by the resource:action it belongs to.
const LOCKED_KEYS: Record<string, SettingsKey> = {
  "contacts:merge": "pset.locked.merge",
  "companies:merge": "pset.locked.merge",
  "deals:merge": "pset.locked.merge",
  "notes:use": "pset.locked.notes",
  "documents:use": "pset.locked.documents",
  "exports:use": "pset.locked.exports",
}

const TEMPLATE_KEYS: Record<string, SettingsKey> = {
  view_only: "pset.template.viewOnly.name",
  standard_user: "pset.template.standardUser.name",
  marketing_manager: "pset.template.marketingManager.name",
  sales_manager: "pset.template.salesManager.name",
  sales_rep: "pset.template.salesRep.name",
}

const ROLE_KEYS: Record<string, SettingsKey> = {
  owner: "users.role.owner",
  admin: "users.role.admin",
  member: "users.role.member",
  viewer: "users.role.viewer",
}

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

export interface PermissionSetLabels {
  resource: (resource: string) => string
  action: (action: string) => string
  scope: (scope: string) => string
  group: (group: string) => string
  role: (role: string) => string
  /** Falls back to the catalog's own sentence when the key is unknown. */
  lockedReason: (resource: string, action: string, reason: string) => string
  templateName: (key: string, name: string) => string
}

export function usePermissionSetLabels(): PermissionSetLabels {
  const { t } = useSettingsLanguage()

  return useMemo(() => {
    const label = (map: Record<string, SettingsKey>, value: string) =>
      map[value] ? t(map[value]) : capitalize(value)
    return {
      resource: resource => label(RESOURCE_KEYS, resource),
      action: action => label(ACTION_KEYS, action),
      scope: scope => label(SCOPE_KEYS, scope),
      group: group => label(GROUP_KEYS, group),
      role: role => label(ROLE_KEYS, role),
      lockedReason: (resource, action, reason) => {
        const key = LOCKED_KEYS[`${resource}:${action}`]
        return key ? t(key) : reason
      },
      templateName: (key, name) => (TEMPLATE_KEYS[key] ? t(TEMPLATE_KEYS[key]) : name),
    }
  }, [t])
}
