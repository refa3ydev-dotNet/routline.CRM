"use client";

import { propertyMessage } from '@/components/properties/property-labels';
import { propertyFieldLabel, propertyObjectLabel } from '@/components/properties/property-labels';
import { settingsFill } from '@/lib/settings-i18n';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { api } from '@/lib/api';
import { propertiesService, type PropertyDefinitionItem, type PropertyFieldTypeItem, type PropertyGroupItem, type PropertySort } from '@/services/properties';

import {
  Search, ChevronDown, Plus, Lock, ExternalLink,
  Filter, SlidersHorizontal, Database, Trash2, Edit3,
  Eye, MoreHorizontal, Loader2
} from 'lucide-react';

import dynamic from 'next/dynamic';

const CreatePropertySidebar = dynamic(
  () => import('@/components/properties/CreatePropertySidebar'),
  { ssr: false }
);

import { ConfirmDialog } from '@/components/shared/ConfirmDialog';


import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';





const OBJECT_TYPES = [
  { value: 'contact', label: 'Contact' },
  { value: 'company', label: 'Company' },
  { value: 'deal', label: 'Deal' },
  { value: 'ticket', label: 'Ticket' },
  { value: 'product', label: 'Product' },
  { value: 'order', label: 'Order' },
  { value: 'task', label: 'Task' },
  { value: 'call', label: 'Call' },
];

export default function PropertiesPage() {
  const { dir, t } = useSettingsLanguage();


  const ACCESS_OPTIONS = [
    { value: 'all', label: t("props.allAccess") },
    { value: 'assigned', label: t("props.assignedAccess") },
    { value: 'everyone_view', label: t("props.everyoneView") },
    { value: 'everyone_edit', label: t("props.everyoneEdit") },
    { value: 'super_admins', label: t("props.superAdminOnly") },
  ];

  const router = useRouter();
  const searchParams = useSearchParams();
  const objectType = searchParams.get('object_type') || 'contact';
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '10');
  const { workspaceId } = useAuth();
  // The server decides with settings.properties:manage. Role names only describe the legacy matrix;
  // in Permission Sets mode an admin still needs an explicit grant.
  const { scopeOf, loaded: permissionsLoaded, error: permissionsError } = useEffectivePermissions();
  const canManage = scopeOf('settings.properties', 'manage') !== 'none';

  const [properties, setProperties] = useState<PropertyDefinitionItem[]>([]);
  const [groups, setGroups] = useState<PropertyGroupItem[]>([]);
  const [isCreateSidebarOpen, setIsCreateSidebarOpen] = useState(false);
  const [propertyToArchive, setPropertyToArchive] = useState<PropertyDefinitionItem | null>(null);
  // Server-side order: the headers write it, and the request sorts the whole result set.
  const [sort, setSort] = useState<{ key: PropertySort; descending: boolean }>({ key: 'name', descending: false });
  const [filters, setFilters] = useState({
    group: 'all',
    fieldType: 'all',
    search: '',
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [dataQualityOn, setDataQualityOn] = useState(false);
  const [objectLabel, setObjectLabel] = useState('');
  const [fieldTypes, setFieldTypes] = useState<PropertyFieldTypeItem[]>([]);
  const [fieldTypesLoading, setFieldTypesLoading] = useState(true);
  const [fieldTypesError, setFieldTypesError] = useState<string | null>(null);
  const [fieldTypeLabels, setFieldTypeLabels] = useState<Record<string, string>>({});
  const [selectedProperty, setSelectedProperty] = useState<PropertyDefinitionItem | null>(null);
  const [userFilter, setUserFilter] = useState<string>('all');
  const [accessFilter, setAccessFilter] = useState<string>('all');
  const [userFilterOpen, setUserFilterOpen] = useState(false);
  const [accessFilterOpen, setAccessFilterOpen] = useState(false);
  const [workspaceUsers, setWorkspaceUsers] = useState<{id: string, name: string}[]>([]);
  const [groupsError, setGroupsError] = useState<string | null>(null);
  const resetPage = () => {
    if (page === 1) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', '1');
    router.replace(`${window.location.pathname}?${params}`);
  };
  const changeFilters = (values: Partial<typeof filters>) => {
    setFilters(previous => ({ ...previous, ...values }));
    resetPage();
  };
  const userFilterRef = useRef<HTMLDivElement>(null);
  const accessFilterRef = useRef<HTMLDivElement>(null);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({
    checkbox: 40,
    name: 150,
    group: 220,
    createdBy: 160,
    usedIn: 100,
    fillRate: 100,
    actions: 120,
  });
  const resizingRef = useRef<string | null>(null);
  const startXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(0);

  const handleResizeStart = (column: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    resizingRef.current = column;
    startXRef.current = e.clientX;
    startWidthRef.current = columnWidths[column];

    const handleMouseMove = (e: MouseEvent) => {
      if (!resizingRef.current) return;
      const diff = (e.clientX - startXRef.current) * (dir === 'rtl' ? -1 : 1);
      const newWidth = Math.max(60, startWidthRef.current + diff);
      setColumnWidths(prev => ({ ...prev, [resizingRef.current!]: newWidth }));
    };

    const handleMouseUp = () => {
      resizingRef.current = null;
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const fetchProperties = async () => {
    if (!workspaceId) return;
    const sequence = ++requestSequence.current;
    setLoading(true);
    setLoadError(null);
    try {
      const { properties: rows, meta } = await propertiesService.list({
        object_type: objectType,
        page,
        limit,
        group: filters.group !== 'all' ? filters.group : undefined,
        field_type: filters.fieldType !== 'all' ? filters.fieldType : undefined,
        search: filters.search || undefined,
        user_filter: userFilter !== 'all' ? userFilter : undefined,
        access_filter: accessFilter !== 'all' ? accessFilter : undefined,
        sort: sort.key,
        descending: sort.descending,
      });
      if (sequence !== requestSequence.current) return;
      setProperties(rows);
      setSelectedProperty(current => current ? rows.find(p => p.id === current.id) || null : null);
      setTotalPages(meta?.totalPages || 1);
      setTotalCount(meta?.total || 0);
      if (meta) {
        window.dispatchEvent(new CustomEvent('properties-counts', {
          detail: { activeCount: meta.activeCount || 0, archivedCount: meta.archivedCount || 0 }
        }));
      }
    } catch (err) {
      if (sequence === requestSequence.current) setLoadError(err instanceof Error ? err.message : "Could not load properties.");
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  };

  const fetchGroups = async () => {
    setGroupsError(null);
    try {
      setGroups(await propertiesService.groups(objectType));
    } catch (err) {
      // The group filter and the group column read this list, so an empty fallback would claim
      // "no groups" instead of showing the failure.
      setGroups([]);
      setGroupsError(err instanceof Error ? err.message : "Could not load property groups.");
    }
  };

  useEffect(() => {
    if (!workspaceId) return;
    fetchProperties();
    setSelectedIds([]);
  }, [workspaceId, objectType, page, limit, filters.group, filters.fieldType, filters.search, userFilter, accessFilter, sort.key, sort.descending]);

  useEffect(() => {
    if (!workspaceId) return;
    fetchGroups();
    fetchFieldTypes();
    const obj = OBJECT_TYPES.find(o => o.value === objectType);
    setObjectLabel(obj?.label || 'Contact properties');
    setSelectedIds([]);
  }, [workspaceId, objectType]);

  useEffect(() => {
    if (!workspaceId) return;
    // Workspace membership drives the "modified by" filter, so it is not a properties request.
    api.get<{ data: { id: string; first_name: string; last_name: string }[] }>('/workspace/members')
      .then(({ data }) => {
        setWorkspaceUsers((data?.data || []).map(m => ({ id: m.id, name: `${m.first_name} ${m.last_name}`.trim() })));
      })
      .catch(() => {});
  }, [workspaceId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userFilterRef.current && !userFilterRef.current.contains(e.target as Node)) {
        setUserFilterOpen(false);
      }
      if (accessFilterRef.current && !accessFilterRef.current.contains(e.target as Node)) {
        setAccessFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchFieldTypes = async () => {
    setFieldTypesLoading(true);
    setFieldTypesError(null);
    try {
      const types = await propertiesService.fieldTypes();
      setFieldTypes(types);
      setFieldTypeLabels(Object.fromEntries(types.map(type => [type.name, type.label])));
    } catch (error) {
      // The catalog is owned by the server; a local copy would hide the failure and offer
      // field types this workspace may not accept.
      setFieldTypes([]);
      setFieldTypeLabels({});
      setFieldTypesError(error instanceof Error ? error.message : "Could not load field types.");
    } finally {
      setFieldTypesLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const toastId = toast.loading(t("props.archiving"));
    try {
      await propertiesService.archive(id);
      toast.success(t("props.archivedSuccess"), { id: toastId });
      fetchProperties();
      window.dispatchEvent(new Event('properties-count-changed'));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("props.archiveFailed"), { id: toastId });
    }
  };

  const handleToggleRequired = async (id: string, current: boolean) => {
    const toastId = toast.loading(current ? t("props.makingOptional") : t("props.makingRequired"));
    try {
      await propertiesService.setRequired(id, !current);
      toast.success(current ? t("props.madeOptional") : t("props.madeRequired"), { id: toastId });
      fetchProperties();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("props.updateFailed"), { id: toastId });
    }
  };

  const handleRestore = async (id: string) => {
    const toastId = toast.loading(t("props.restoring"));
    try {
      await propertiesService.restore(id);
      toast.success(t("props.restored"), { id: toastId });
      fetchProperties();
      window.dispatchEvent(new Event('properties-count-changed'));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("props.restoreFailed"), { id: toastId });
    }
  };

  const toggleSort = (key: PropertySort) => {
    setSort(current => current.key === key ? { key, descending: !current.descending } : { key, descending: false });
    resetPage();
  };
  const sortArrow = (key: PropertySort) => sort.key === key ? (sort.descending ? '↓' : '↑') : '↕';


  const getRouteForObject = (objType: string) => {
    const routes: Record<string, string> = {
      contact: '/settings/contacts',
      company: '/settings/companies',
      deal: '/settings/deals',
      ticket: '/settings/tickets',
      product: '/settings/products',
    };
    return routes[objType] || '/settings/contacts';
  };

  const allSelected = properties.length > 0 && properties.every(p => selectedIds.includes(p.id));
  const propertyFieldTypes = [...new Set(properties.map(p => p.field_type))];

  return (
    <div className="space-y-6">
      {/* Object Type Selector */}
      <Card className="border-border shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <Database className="w-4 h-4 text-[var(--color-hs-border)]" />
              <span className="text-[13px] text-muted-foreground">{t("objs.selectObject")}</span>
              <Select dir={dir} value={objectType} onValueChange={(val) => {
                setFilters(prev => ({ ...prev, group: 'all', fieldType: 'all', search: '' }));
                const searchParams = new URLSearchParams(window.location.search);
                searchParams.set('object_type', val);
                searchParams.set('page', '1');
                router.push(`${window.location.pathname}?${searchParams}`);
              }}>
                <SelectTrigger className="border-border focus:ring-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OBJECT_TYPES.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>{propertyObjectLabel(t, opt.value, opt.label)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col 2xl:flex-row gap-6 items-start">
      {/* Properties Table */}
      <Card className="w-full border-border shadow-sm flex-1 min-w-0">
        {/* Filter Bar */}
        <div className="flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-4 p-4 border-b border-border bg-background">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Filter className="w-4 h-4 text-muted-foreground/60" />
              <Select dir={dir} value={filters.group} onValueChange={(val) => changeFilters({ group: val })}>
                <SelectTrigger className="h-9 border-border text-[13px]">
                  <SelectValue placeholder={t("props.allGroups")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("props.allGroups")}</SelectItem>
                  {groups.map(g => (
                    <SelectItem key={g.id} value={g.name}>{g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-muted-foreground/60" />
              <Select dir={dir} value={filters.fieldType} onValueChange={(val) => changeFilters({ fieldType: val })}
                disabled={fieldTypesLoading || fieldTypesError !== null}>
                <SelectTrigger className="h-9 border-border text-[13px]">
                  <SelectValue placeholder={t("props.allFieldTypes")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("props.allFieldTypes")}</SelectItem>
                  {fieldTypes.map(ft => (
                    <SelectItem key={ft.name} value={ft.name} disabled={ft.locked}>{propertyFieldLabel(t, ft.name, fieldTypeLabels[ft.name] || ft.name)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="relative" ref={userFilterRef}>
              <button onClick={() => { setUserFilterOpen(!userFilterOpen); setAccessFilterOpen(false); }}
                className="flex items-center gap-1.5 h-9 text-[13px] text-foreground px-3 border border-border rounded-md hover:bg-accent">
                {userFilter === 'all' ? t("props.allUsers") : workspaceUsers.find(u => u.id === userFilter)?.name || t("props.allUsers")}
                <ChevronDown className="w-3 h-3 text-muted-foreground/60" />
              </button>
              {userFilterOpen && (
                <div className="absolute z-50 w-52 border border-border rounded-md bg-popover shadow-md mt-1">
                  <div onClick={() => { setUserFilter('all'); resetPage(); setUserFilterOpen(false); }}
                    className="px-3 py-2 text-[13px] text-foreground hover:bg-accent cursor-pointer flex items-center gap-2">
                    <Checkbox checked={userFilter === 'all'} className="pointer-events-none accent-[var(--color-hs-blue)]" />
                    {t("props.allUsers")}
                  </div>
                  {workspaceUsers.map(u => (
                    <div key={u.id} onClick={() => { setUserFilter(u.id); resetPage(); setUserFilterOpen(false); }}
                      className="px-3 py-2 text-[13px] text-foreground hover:bg-accent cursor-pointer flex items-center gap-2">
                      <Checkbox checked={userFilter === u.id} className="pointer-events-none accent-[var(--color-hs-blue)]" />
                      {u.name}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="relative" ref={accessFilterRef}>
              <button onClick={() => { setAccessFilterOpen(!accessFilterOpen); setUserFilterOpen(false); }}
                className="flex items-center gap-1.5 h-9 text-[13px] text-foreground px-3 border border-border rounded-md hover:bg-accent">
                {ACCESS_OPTIONS.find(o => o.value === accessFilter)?.label || t("props.allAccess")}
                <ChevronDown className="w-3 h-3 text-muted-foreground/60" />
              </button>
              {accessFilterOpen && (
                <div className="absolute z-50 w-60 border border-border rounded-md bg-popover shadow-md mt-1">
                  {ACCESS_OPTIONS.map(opt => (
                    <div key={opt.value} onClick={() => { setAccessFilter(opt.value); resetPage(); setAccessFilterOpen(false); }}
                      className={`px-3 py-2 text-[13px] text-foreground hover:bg-accent cursor-pointer ${accessFilter === opt.value ? 'bg-accent' : ''}`}>
                      {opt.label}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 max-w-full">
            <div className="relative">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/60" />
              <Input
                placeholder={t("props.search")}
                value={filters.search}
                onChange={(e) => changeFilters({ search: e.target.value })}
                maxLength={200}
                className="ps-9 pe-3 py-2 h-9 border-border focus-visible:ring-primary text-[13px] w-60"
              />
            </div>
            <div className="flex items-center gap-2">
              <Lock className={`w-4 h-4 ${dataQualityOn ? 'text-primary' : 'text-muted-foreground/60'}`} />
              <span className={`whitespace-nowrap text-[13px] ${dataQualityOn ? 'text-foreground' : 'text-muted-foreground/60'}`}>
                {dataQualityOn ? t("props.qualityOn") : t("props.qualityOff")}
              </span>
            </div>
            <CreatePropertyButton onClick={() => setIsCreateSidebarOpen(true)} />
          </div>
        </div>

        {permissionsError && (
          <div role="status" className="border-b border-border bg-muted/40 px-4 py-3 text-[13px] text-muted-foreground">
            {t("props.permissionsUnknown")}
          </div>
        )}

        {groupsError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-destructive/10 px-4 py-3 text-[13px] text-destructive">
            <span>{t("props.groupsErrorCaption")} {propertyMessage(t, groupsError)}</span>
            <Button variant="outline" className="h-8" onClick={() => { void fetchGroups(); }}>{t("props.retryGroups")}</Button>
          </div>
        )}

        {fieldTypesError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-destructive/10 px-4 py-3 text-[13px] text-destructive">
            <span>{t("props.fieldCatalogErrorCaption")} {propertyMessage(t, fieldTypesError)}</span>
            <Button variant="outline" className="h-8" onClick={() => { void fetchFieldTypes(); }}>{t("props.retryFieldTypes")}</Button>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <Table style={{ tableLayout: 'fixed' }}>
            <TableHeader>
              <TableRow className="border-b border-border">
                <TableHead className="px-4 relative" style={{ width: columnWidths.checkbox }}>
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={(checked) => {
                      setSelectedIds(checked ? properties.map(p => p.id) : []);
                    }}
                  />
                </TableHead>
                <TableHead className="px-4 relative" style={{ width: 150, maxWidth: 150 }}>
                  <button onClick={() => toggleSort('name')} className="cursor-pointer hover:underline"
                    aria-label={settingsFill(t("props.sortName"), { direction: sort.key === 'name' && !sort.descending ? t("props.descending") : t("props.ascending") })}>
                    {t("currency.addName")} {sortArrow('name')}
                  </button>
                  <div
                    className="absolute end-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary opacity-0 hover:opacity-100 transition-opacity"
                    onMouseDown={(e) => handleResizeStart('name', e)}
                  />
                </TableHead>
                <TableHead className="px-4 relative" style={{ width: columnWidths.group }}>
                  <button onClick={() => toggleSort('group')} className="cursor-pointer hover:underline"
                    aria-label={settingsFill(t("props.sortGroup"), { direction: sort.key === 'group' && !sort.descending ? t("props.descending") : t("props.ascending") })}>
                    {t("props.group")} {sortArrow('group')}
                  </button>
                  <div
                    className="absolute end-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary opacity-0 hover:opacity-100 transition-opacity"
                    onMouseDown={(e) => handleResizeStart('group', e)}
                  />
                </TableHead>
                <TableHead className="px-4 relative" style={{ width: columnWidths.createdBy }}>
                  <button onClick={() => toggleSort('created_by')} className="cursor-pointer hover:underline"
                    aria-label={settingsFill(t("props.sortCreator"), { direction: sort.key === 'created_by' && !sort.descending ? t("props.descending") : t("props.ascending") })}>
                    {t("props.createdBy")} {sortArrow('created_by')}
                  </button>
                  <div
                    className="absolute end-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary opacity-0 hover:opacity-100 transition-opacity"
                    onMouseDown={(e) => handleResizeStart('createdBy', e)}
                  />
                </TableHead>
                {/* No usage data is recorded, so this header offers no order instead of a dead arrow. */}
                <TableHead className="px-4 relative" style={{ width: columnWidths.usedIn }} title={t("props.usageUnavailable")}>
                  {t("props.usedIn")}
                  <div
                    className="absolute end-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary opacity-0 hover:opacity-100 transition-opacity"
                    onMouseDown={(e) => handleResizeStart('usedIn', e)}
                  />
                </TableHead>
                <TableHead className="px-4 relative" style={{ width: columnWidths.fillRate }}>
                  {t("props.fillRate")}
                  <div
                    className="absolute end-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary opacity-0 hover:opacity-100 transition-opacity"
                    onMouseDown={(e) => handleResizeStart('fillRate', e)}
                  />
                </TableHead>
                <TableHead className="px-4 text-end relative" style={{ width: columnWidths.actions }}>
                  {t("currency.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadError ? (
                <TableRow><TableCell colSpan={7} className="py-8 text-center">
                  <p role="alert">{propertyMessage(t, loadError)}</p>
                  <Button variant="outline" className="mt-3" onClick={fetchProperties}>{t("common.retry")}</Button>
                </TableCell></TableRow>
              ) : loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
                  </TableCell>
                </TableRow>
              ) : properties.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                    {t("props.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                properties.map((prop) => (
                  <TableRow
                    key={prop.id}
                    className={`group hover:bg-accent transition-colors cursor-pointer ${selectedProperty?.id === prop.id ? 'bg-accent' : ''}`}
                    onClick={() => setSelectedProperty(selectedProperty?.id === prop.id ? null : prop)}
                  >
                    <TableCell className="px-4" style={{ width: columnWidths.checkbox }} onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.includes(prop.id)}
                        onCheckedChange={(checked) => {
                          setSelectedIds(prev =>
                            checked ? [...prev, prop.id] : prev.filter(id => id !== prop.id)
                          );
                        }}
                      />
                    </TableCell>
                    <TableCell className="px-4 overflow-hidden" style={{ width: columnWidths.name, maxWidth: columnWidths.name }} onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-col min-w-0">
                        <Link
                          href={`/settings/properties/${prop.id}/edit`}
                          className="text-[14px] font-bold text-primary truncate hover:underline"
                        >
                          {prop.label}
                        </Link>
                        <span className="text-[12px] text-muted-foreground">
                          {propertyFieldLabel(t, prop.field_type, fieldTypeLabels[prop.field_type] || prop.field_type)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4" style={{ width: columnWidths.group }}>
                      <span className="text-[13px] text-foreground">
                        {prop.group_name || '—'}
                      </span>
                    </TableCell>
                    <TableCell className="px-4" style={{ width: columnWidths.createdBy }}>
                      <span className="text-[13px] text-foreground">
                        {prop.created_by}
                      </span>
                    </TableCell>
                    <TableCell className="px-4" style={{ width: columnWidths.usedIn }} onClick={(e) => e.stopPropagation()}>
                      <span className="text-[13px] text-primary cursor-pointer hover:underline font-medium">
                        —
                      </span>
                    </TableCell>
                    <TableCell className="px-4" style={{ width: columnWidths.fillRate }}>
                      <span className="text-[13px] text-muted-foreground">
                        —
                      </span>
                    </TableCell>
                    <TableCell className="px-4" style={{ width: columnWidths.actions }} onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {prop.is_required ? (
                          <Badge variant="default" className="text-[10px] h-5 px-1.5 bg-foreground text-primary-foreground">{t("props.required")}</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] h-5 px-1.5">{t("props.optional")}</Badge>
                        )}
                        <DropdownMenu dir={dir}>
                            <DropdownMenuTrigger asChild>
                            <Button disabled={!canManage} aria-label={settingsFill(t("props.actionsFor"), { name: prop.label })} variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44 border-border">
                            <DropdownMenuLabel className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider px-3">{t("currency.actions")}</DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-border" />
                            <DropdownMenuItem
                              className="text-[13px] text-foreground focus:bg-accent focus:text-primary cursor-pointer px-3 py-2"
                              onClick={() => router.push(`/settings/properties/${prop.id}/edit`)}
                            >
                              <Edit3 className="w-3.5 h-3.5 me-2" />
                              {t("pset.action.edit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-[13px] text-foreground focus:bg-accent focus:text-primary cursor-pointer px-3 py-2"
                              onClick={() => handleToggleRequired(prop.id, prop.is_required)}
                            >
                              {prop.is_required ? t("props.markOptional") : t("props.markRequired")}
                            </DropdownMenuItem>
                            {prop.is_archived ? (
                              <DropdownMenuItem className="text-[13px] text-primary focus:bg-accent cursor-pointer px-3 py-2">
                                <ExternalLink className="w-3.5 h-3.5 me-2" />
                                {t("props.restore")}
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                className="text-[13px] text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer px-3 py-2"
                                onSelect={(e) => {
                                  e.preventDefault();
                                  setPropertyToArchive(prop);
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5 me-2" />
                                {t("props.archive")}
                              </DropdownMenuItem>
                            )}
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

        {/* Pagination */}
        <div className="p-4 border-t border-border flex flex-col sm:flex-row justify-between items-center gap-4 text-[13px] text-muted-foreground">
          <div className="flex items-center gap-4">
            <span>{t("props.showing")} {properties.length} {t("props.of")} {totalCount} {t("props.propertiesLower")}</span>
            <div className="flex items-center gap-2">
              <span className="text-[12px]">{t("props.showCount")}</span>
              <Select dir={dir} value={limit.toString()} onValueChange={(val) => {
                const sp = new URLSearchParams(window.location.search);
                sp.set('limit', val);
                sp.set('page', '1');
                router.push(`${window.location.pathname}?${sp}`);
              }}>
                <SelectTrigger className="h-8 border-border text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious text={t("security.previous")} aria-label={t("security.previous")}
                  onClick={() => {
                    if (page > 1) {
                      const sp = new URLSearchParams(window.location.search);
                      sp.set('page', (page - 1).toString());
                      router.push(`${window.location.pathname}?${sp}`);
                    }
                  }}
                  className={page <= 1 ? 'cursor-not-allowed opacity-50' : ''}
                />
              </PaginationItem>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const p = i + 1;
                return (
                  <PaginationItem key={p}>
                    <PaginationLink
                      isActive={p === page}
                      onClick={() => {
                        const sp = new URLSearchParams(window.location.search);
                        sp.set('page', p.toString());
                        router.push(`${window.location.pathname}?${sp}`);
                      }}
                    >
                      {p}
                    </PaginationLink>
                  </PaginationItem>
                );
              })}
              {totalPages > 5 && <PaginationEllipsis />}
              <PaginationItem>
                <PaginationNext text={t("security.next")} aria-label={t("security.next")}
                  onClick={() => {
                    if (page < totalPages) {
                      const sp = new URLSearchParams(window.location.search);
                      sp.set('page', (page + 1).toString());
                      router.push(`${window.location.pathname}?${sp}`);
                    }
                  }}
                  className={page >= totalPages ? 'cursor-not-allowed opacity-50' : ''}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </Card>

      {/* Right Panel - Property Details */}
      <div className="w-full 2xl:w-[340px] shrink-0 space-y-4">
        {selectedProperty ? (
          <>
            <div className="rounded-[8px] border border-border bg-card shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground">{t("props.info")}</h3>
                <button
                  onClick={() => setSelectedProperty(null)}
                  className="text-muted-foreground/60 hover:text-foreground text-[18px] leading-none cursor-pointer"
                >
                  ×
                </button>
              </div>
              <div className="px-4 py-4 space-y-4">
                <div>
                  <p className="text-[16px] font-bold text-foreground">{selectedProperty.label}</p>
                  <p className="text-[12px] text-muted-foreground mt-0.5">{propertyFieldLabel(t, selectedProperty.field_type, fieldTypeLabels[selectedProperty.field_type] || selectedProperty.field_type)}</p>
                </div>
                <div className="h-px bg-border" />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("props.group")}</p>
                    <p className="text-[13px] text-foreground">{selectedProperty.group_name || '—'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("props.createdBy")}</p>
                    <p className="text-[13px] text-foreground">{selectedProperty.created_by}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("props.created")}</p>
                    <p className="text-[13px] text-foreground">{selectedProperty.created_at ? new Date(selectedProperty.created_at).toLocaleDateString() : '—'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("psets.col.updated")}</p>
                    <p className="text-[13px] text-foreground">{selectedProperty.updated_at ? new Date(selectedProperty.updated_at).toLocaleDateString() : '—'}</p>
                  </div>
                </div>
                {selectedProperty.description && (
                  <>
                    <div className="h-px bg-border" />
                    <div>
                      <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{t("teams.description")}</p>
                      <p className="text-[13px] text-foreground">{selectedProperty.description}</p>
                    </div>
                  </>
                )}
                <div className="h-px bg-border" />
                <div className="flex items-center gap-2">
                  {selectedProperty.is_required ? (
                    <Badge className="text-[11px] h-5 px-2 bg-primary text-primary-foreground">{t("props.required")}</Badge>
                  ) : (
                    <Badge variant="outline" className="text-[11px] h-5 px-2">{t("props.optional")}</Badge>
                  )}
                  {selectedProperty.is_archived && (
                    <Badge variant="outline" className="text-[11px] h-5 px-2 text-status-warning border-status-warning/30">{t("props.archived")}</Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-[8px] border border-border bg-card shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-border">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground">{t("currency.actions")}</h3>
              </div>
              <div className="px-4 py-3 space-y-1">
                <button
                  onClick={() => router.push(`/settings/properties/${selectedProperty.id}/edit`)}
                  className="w-full text-start px-3 py-2 rounded text-[13px] text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {t("props.edit")}
                </button>
                <button
                  onClick={() => handleToggleRequired(selectedProperty.id, selectedProperty.is_required)}
                  disabled={!canManage}
                  className="w-full text-start px-3 py-2 rounded text-[13px] text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {selectedProperty.is_required ? t("props.markOptional") : t("props.markRequired")}
                </button>
                {selectedProperty.is_archived ? (
                  <button
                    onClick={() => handleRestore(selectedProperty.id)}
                    className="w-full text-start px-3 py-2 rounded text-[13px] text-primary hover:bg-accent flex items-center gap-2 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {t("props.restore")}
                  </button>
                ) : (
                  <button
                    onClick={() => setPropertyToArchive(selectedProperty)}
                    disabled={!canManage}
                    className="w-full text-start px-3 py-2 rounded text-[13px] text-destructive hover:bg-destructive/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t("props.archive")}
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-[8px] border border-border bg-card shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground">{t("props.info")}</h3>
            </div>
            <div className="px-4 py-8 text-center">
              <p className="text-[13px] text-muted-foreground/60">{t("props.selectInfo")}</p>
            </div>
          </div>
        )}
      </div>
      </div>

      <CreatePropertySidebar
        isOpen={isCreateSidebarOpen}
        onClose={() => setIsCreateSidebarOpen(false)}
        objectType={objectType}
        onCreated={() => {
          fetchProperties();
          fetchGroups();
          window.dispatchEvent(new Event('properties-count-changed'));
        }}
      />

      <ConfirmDialog dir={dir}
        open={propertyToArchive !== null}
        onOpenChange={(open) => { if (!open) setPropertyToArchive(null); }}
        title={t("props.archiveTitle")}
        description={settingsFill(t("props.archiveConfirmShort"), { name: propertyToArchive?.label || '' })}
        confirmText={t("props.archive")}
        cancelText={t("common.cancel")}
        variant="destructive"
        onConfirm={() => {
          if (propertyToArchive) {
            handleDelete(propertyToArchive.id);
            setPropertyToArchive(null);
          }
        }}
      />
    </div>
  );
}

// Create Property Button - Opens the create property sidebar
function CreatePropertyButton({ onClick }: { onClick: () => void }) {
  const { t } = useSettingsLanguage();

  // Creating a definition needs settings.properties:manage, which the matrix reports exactly.
  const { scopeOf, loaded: permissionsLoaded } = useEffectivePermissions();
  const canManage = scopeOf('settings.properties', 'manage') !== 'none';
  return (
    <Button
      className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2 font-bold"
      onClick={onClick}
      disabled={!permissionsLoaded || !canManage}
    >
      <Plus className="w-4 h-4" />
      {t("props.create")}
    </Button>
  );
}
