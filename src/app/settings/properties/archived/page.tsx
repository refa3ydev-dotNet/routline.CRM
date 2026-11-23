"use client";

import { propertyFieldLabel, propertyMessage } from '@/components/properties/property-labels';
import { settingsFill } from '@/lib/settings-i18n';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { toast } from 'sonner';
import { Trash2, MoreHorizontal, ExternalLink } from 'lucide-react';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';

interface Property {
  id: string;
  label: string;
  field_type: string;
  group_name: string;
  created_by: string;
  is_archived: boolean;
}

export default function ArchivedPage() {
  const { dir, t } = useSettingsLanguage();

  const { workspaceId } = useAuth();
  const objectType = useSearchParams().get('object_type') || 'contact';
  // Restoring or deleting follows the settings matrix, not the role; a viewer keeps the read view.
  const { scopeOf, loaded: permissionsLoaded } = useEffectivePermissions();
  const canManage = scopeOf('settings.properties', 'manage') !== 'none';
  const [archivedProperties, setArchivedProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const sequenceRef = useRef(0);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchArchived = useCallback(async () => {
    if (!workspaceId) return;
    const sequence = ++sequenceRef.current;
    setLoading(true); setLoadError(null);
    const { data, error } = await api.get<{ properties: Property[]; meta: { total: number } }>('/settings/properties', {
      object_type: objectType, archived: true, page, limit: 20, search: searchTerm,
    });
    if (sequence !== sequenceRef.current) return;
    if (error || !data) setLoadError(error || "Could not load archived properties.");
    else { setArchivedProperties(data.properties); setTotal(data.meta.total); }
    setLoading(false);
  }, [workspaceId, objectType, page, searchTerm]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) fetchArchived(); });
    return () => { active = false; sequenceRef.current++; };
  }, [fetchArchived]);

  const handleRestore = async (id: string) => {
    setBusyId(id);
    try {
      const { error } = await api.patch(`/settings/properties/${id}`, { restore: true });
      if (error) throw new Error(error);
      if (!error) {
        await fetchArchived();
        toast.success(t("props.restored"));
        window.dispatchEvent(new Event('properties-count-changed'));
      }
    } catch (error) { toast.error(error instanceof Error ? error.message : t("props.restoreFailed")); }
    finally { setBusyId(null); }
  };

  const handlePermanentlyDelete = async (id: string) => {
    if (!confirm(t("props.permanentDeleteConfirm"))) return;
    setBusyId(id);
    try {
      const { error } = await api.delete(`/settings/properties/${id}?permanent=true`);
      if (error) throw new Error(error);
      if (!error) {
        await fetchArchived();
        toast.success(t("props.permanentDeleted"));
        window.dispatchEvent(new Event('properties-count-changed'));
      }
    } catch (error) { toast.error(error instanceof Error ? error.message : t("props.permanentDeleteFailed")); }
    finally { setBusyId(null); }
  };

  const FIELD_TYPE_LABELS: Record<string, string> = {
    single_line_text: t("props.field.singleLine"),
    multi_line_text: t("props.field.multiLine"),
    number: t("props.field.number"),
    dropdown: t("props.field.dropdown"),
    multiple_checkboxes: t("props.field.multiCheckbox"),
    date: t("props.field.date"),
    date_time: t("props.field.datetime"),
    rich_text: t("props.field.richText"),
    boolean: t("props.field.boolean"),
    phone: t("profile.phonePlaceholder"),
    email: t("notifications.channel.email"),
    url: 'URL',
  };

  const filtered = archivedProperties;

  return (
    <div className="space-y-6">
      <p className="text-[14px] text-foreground">
        {t("props.archivedHint")}
      </p>

      <div className="flex items-center justify-between">
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/60" />
          <Input
            placeholder={t("props.archivedSearch")}
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
            className="ps-9 pe-3 py-2 h-9 border-border text-[13px] w-64"
          />
        </div>
        <span className="text-[13px] text-muted-foreground">
          {settingsFill(t("props.archivedCount"), { count: String(total) })}
        </span>
      </div>

      <Card className="border-border shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border">
                <TableHead>{t("currency.addName")}</TableHead>
                <TableHead>{t("props.fieldType")}</TableHead>
                <TableHead>{t("props.group")}</TableHead>
                <TableHead>{t("props.createdBy")}</TableHead>
                <TableHead className="text-end">{t("currency.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadError ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center">
                  <p role="alert">{propertyMessage(t, loadError)}</p><Button onClick={fetchArchived} variant="outline">{t("common.retry")}</Button>
                </TableCell></TableRow>
              ) : loading ? (
                <TableRow><TableCell colSpan={5} className="py-8 text-center" role="status">{t("props.archivedLoading")}</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                    {t("props.archivedEmpty")}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((prop) => (
                  <TableRow key={prop.id} className="group hover:bg-[var(--color-hs-light-bg)] transition-colors border-b border-border last:border-b-0">
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-[14px] font-bold text-foreground transition-colors">{prop.label}</span>
                        <span className="text-[12px] text-muted-foreground">
                          {propertyFieldLabel(t, prop.field_type, FIELD_TYPE_LABELS[prop.field_type] || prop.field_type)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-[13px] text-foreground transition-colors">{propertyFieldLabel(t, prop.field_type, FIELD_TYPE_LABELS[prop.field_type] || prop.field_type)}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-[13px] text-muted-foreground">{prop.group_name}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-[13px] text-foreground transition-colors">{prop.created_by}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <DropdownMenu dir={dir}>
                          <DropdownMenuTrigger asChild>
                            <Button disabled={!permissionsLoaded || !canManage || busyId === prop.id} aria-label={settingsFill(t("props.actionsFor"), { name: prop.label })} variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-[var(--color-hs-border-light)]">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44 border-border">
                            <DropdownMenuLabel className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider px-3">{t("currency.actions")}</DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-[var(--color-hs-border)]" />
                            <DropdownMenuItem
                              className="text-[13px] text-[var(--color-hs-blue)] focus:bg-[var(--color-hs-light-bg)] cursor-pointer px-3 py-2"
                              onClick={() => handleRestore(prop.id)}
                            >
                              <ExternalLink className="w-3.5 h-3.5 me-2" />
                              {t("props.restore")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-[13px] text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer px-3 py-2"
                              onClick={() => handlePermanentlyDelete(prop.id)}
                            >
                              <Trash2 className="w-3.5 h-3.5 me-2" />
                              {t("props.permanentDelete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
      <div className="flex items-center justify-end gap-3">
        <Button variant="outline" disabled={loading || page === 1} onClick={() => setPage(p => p - 1)}>{t("security.previous")}</Button>
        <span>{t("props.page")} {page}</span>
        <Button variant="outline" disabled={loading || page * 20 >= total} onClick={() => setPage(p => p + 1)}>{t("security.next")}</Button>
      </div>
    </div>
  );
}
