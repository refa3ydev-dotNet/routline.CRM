"use client";

import { propertyMessage } from '@/components/properties/property-labels';
import { settingsFill } from '@/lib/settings-i18n';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit3, MoreHorizontal, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/use-auth';
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { useSearchParams } from 'next/navigation';

interface PropertyGroup {
  id: string;
  object_type: string;
  name: string;
  display_order: number;
  created_at: string;
  property_count?: number;
}



export default function GroupsPage() {
  const { dir, t } = useSettingsLanguage();

  const OBJECT_TYPES = [
    { value: 'contact',  label: t("audit.category.contact") },
    { value: 'company',  label: t("audit.category.company") },
    { value: 'deal',     label: t("audit.category.deal") },
    { value: 'ticket',   label: t("props.object.ticket") },
    { value: 'product',  label: t("props.object.product") },
    { value: 'order',    label: t("props.object.order") },
    { value: 'task',     label: t("audit.category.task") },
  ];

  const { workspaceId } = useAuth();
  const objectType = useSearchParams().get('object_type') || 'contact';
  // Property governance follows settings.properties:manage, not the role, so an admin without the
  // grant sees the same read-only page the server would enforce.
  const { scopeOf, loaded: permissionsLoaded } = useEffectivePermissions();
  const canManage = scopeOf('settings.properties', 'manage') !== 'none';
  const [groups, setGroups]                   = useState<PropertyGroup[]>([]);
  const [loading, setLoading]                 = useState(true);
  const [loadError, setLoadError]             = useState<string | null>(null);

  const [dialogOpen, setDialogOpen]           = useState(false);
  const [newGroupName, setNewGroupName]        = useState('');
  const [selectedObjectType, setSelectedObjectType] = useState('contact');
  const [creating, setCreating]               = useState(false);

  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [renamingGroup, setRenamingGroup]       = useState<PropertyGroup | null>(null);
  const [renameValue, setRenameValue]           = useState('');
  const [renaming, setRenaming]                 = useState(false);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      fetchGroups();
      setSelectedObjectType(objectType);
    });
    return () => { active = false; };
  }, [workspaceId, objectType]);

  async function fetchGroups() {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await api.get<{ groups: PropertyGroup[] }>('/settings/property-groups', { object_type: objectType });
      if (error) throw new Error(error);
      setGroups(data?.groups ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : t("props.groupsLoadFailedShort"));
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateGroup() {
    if (!newGroupName.trim()) return;
    setCreating(true);
    try {
      const { data, error } = await api.post<{ group: PropertyGroup }>('/settings/property-groups', {
        object_type: selectedObjectType,
        name: newGroupName.trim(),
      });
      if (error) {
        throw new Error(error);
      }
      if (data!.group.object_type === objectType) setGroups(prev => [...prev, { ...data!.group, property_count: 0 }]);
      toast.success(t("props.groupCreated"));
      setDialogOpen(false);
      setNewGroupName('');
      setSelectedObjectType(objectType);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t("currency.unknownError"));
    } finally {
      setCreating(false);
    }
  }

  function openRename(group: PropertyGroup) {
    setRenamingGroup(group);
    setRenameValue(group.name);
    setRenameDialogOpen(true);
  }

  async function handleRename() {
    if (!renamingGroup || !renameValue.trim()) return;
    setRenaming(true);
    try {
      const { error } = await api.patch(`/settings/property-groups/${renamingGroup.id}`, {
        name: renameValue.trim(),
      });
      if (error) {
        throw new Error(error);
      }
      setGroups(prev =>
        prev.map(g => g.id === renamingGroup.id ? { ...g, name: renameValue.trim() } : g)
      );
      toast.success(t("props.groupRenamed"));
      setRenameDialogOpen(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t("currency.unknownError"));
    } finally {
      setRenaming(false);
    }
  }

  async function handleDeleteGroup(id: string) {
    if (!confirm(t("props.groupDeleteConfirm"))) return;
    try {
      const { error } = await api.delete(`/settings/property-groups/${id}`);
      if (error) {
        throw new Error(error);
      }
      setGroups(prev => prev.filter(g => g.id !== id));
      toast.success(t("props.groupDeleted"));
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t("currency.unknownError"));
    }
  }

  return (
    <div className="space-y-6">

      <div className="flex items-center justify-between">
        <p className="text-[14px] text-foreground">
          {t("props.organizeGroups")}
        </p>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button disabled={!permissionsLoaded || !canManage} className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2 font-bold">
              <Plus className="w-4 h-4" /> {t("props.createGroup")}
            </Button>
          </DialogTrigger>
          <DialogContent closeLabel={t("props.close")} dir={dir} className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-foreground">{t("props.createGroupTitle")}</DialogTitle>
              <DialogDescription className="text-[13px] text-muted-foreground">
                {t("props.groupHint")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-[13px] font-bold text-foreground">{t("props.objectType")}</Label>
                <Select dir={dir} value={selectedObjectType} onValueChange={setSelectedObjectType}>
                  <SelectTrigger className="border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {OBJECT_TYPES.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[13px] font-bold text-foreground">
                  {t("props.groupName")} <span className="text-destructive">*</span>
                </Label>
                <Input
                  placeholder={t("props.groupExample")}
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleCreateGroup()}
                  className="border-border focus-visible:ring-primary"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} className="border-border">
                {t("common.cancel")}
              </Button>
              <Button onClick={handleCreateGroup} disabled={!newGroupName.trim() || creating}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : t("audit.action.create")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent closeLabel={t("props.close")} dir={dir} className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground">{t("props.renameGroup")}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label className="text-[13px] font-bold text-foreground">{t("props.groupName")}</Label>
            <Input
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleRename()}
              className="mt-2 border-border focus-visible:ring-primary"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameDialogOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={handleRename} disabled={!renameValue.trim() || renaming}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
              {renaming ? <Loader2 className="w-4 h-4 animate-spin" /> : t("props.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {loadError ? (
        <div className="p-6"><p role="alert">{propertyMessage(t, loadError)}</p><Button onClick={fetchGroups} variant="outline">{t("common.retry")}</Button></div>
      ) : loading ? (
        <div className="space-y-4">
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-48" />
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <p className="text-center text-[13px] text-muted-foreground py-12">
          {t("props.groupsEmpty")}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("props.groupNameCapital")}</TableHead>
              <TableHead>{t("props.objectTypeCapital")}</TableHead>
              <TableHead className="text-end">{t("sidebar.properties")}</TableHead>
              <TableHead className="w-[50px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map(group => (
              <TableRow key={group.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[var(--color-hs-blue)]/10 flex items-center justify-center flex-none">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 text-[var(--color-hs-blue)]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <rect x="3" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="3" width="7" height="7" rx="1" />
                        <rect x="3" y="14" width="7" height="7" rx="1" />
                        <rect x="14" y="14" width="7" height="7" rx="1" />
                      </svg>
                    </div>
                    <span className="text-[14px] font-bold text-foreground">{group.name}</span>
                  </div>
                </TableCell>
                <TableCell className="text-[13px] text-muted-foreground">
                  {OBJECT_TYPES.find(o => o.value === group.object_type)?.label ?? group.object_type}
                </TableCell>
                <TableCell className="text-[13px] text-muted-foreground text-end">
                  {group.property_count ?? 0}
                </TableCell>
                <TableCell>
                  <DropdownMenu dir={dir}>
                    <DropdownMenuTrigger asChild>
                      <Button disabled={!permissionsLoaded || !canManage} aria-label={settingsFill(t("props.groupActionsFor"), { name: group.name })} variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40 border-border">
                      <DropdownMenuLabel className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider px-3">
                        {t("currency.actions")}
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator className="bg-[var(--color-hs-border)]" />
                      <DropdownMenuItem
                        onClick={() => openRename(group)}
                        className="text-[13px] text-foreground focus:bg-[var(--color-hs-light-bg)] focus:text-[var(--color-hs-blue)] cursor-pointer px-3 py-2"
                      >
                        <Edit3 className="w-3.5 h-3.5 me-2" /> {t("props.rename")}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleDeleteGroup(group.id)}
                        className="text-[13px] text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer px-3 py-2"
                      >
                        <Trash2 className="w-3.5 h-3.5 me-2" /> {t("audit.action.delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
