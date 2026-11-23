"use client"

import { useEffect, useState } from "react"
import { api } from "@/lib/api"
import { useAuth } from "@/hooks/use-auth"

export type ObjectType =
  | "contact" | "company" | "deal" | "ticket" | "product" | "order"
  | "document" | "task"

export interface PropertyFromDB {
  id: string
  name: string
  label: string
  field_type: string
  group_name: string | null
  object_type: ObjectType
  display_order: number | null
  is_archived: boolean
  options?: Array<{ label: string; value: string; color?: string }>
  option_style?: string
}

export function useProperties(
  objectType: ObjectType,
  options?: { includeArchived?: boolean }
) {
  const [properties, setProperties] = useState<PropertyFromDB[]>([])
  const [loading, setLoading] = useState(true)
  const { workspaceId, loading: authLoading } = useAuth()

  useEffect(() => {
    if (!workspaceId) {
      if (!authLoading) setLoading(false) // eslint-disable-line react-hooks/set-state-in-effect -- legitimate: stop loading when auth confirms no workspace
      return
    }

    let cancelled = false

    async function fetchProperties() {
      const { data } = await api.get<{ data: PropertyFromDB[] }>('/crm/properties', {
        object_type: objectType,
        // The record page needs archived rows too: it must tell "this property
        // was archived" apart from "this key was never a property".
        include_archived: options?.includeArchived || undefined,
      })

      if (!cancelled) {
        setProperties((data?.data || []) as unknown as PropertyFromDB[])
        setLoading(false)
      }
    }

    fetchProperties()
    return () => { cancelled = true }
  }, [objectType, workspaceId, authLoading, options?.includeArchived])

  return { properties, loading }
}
