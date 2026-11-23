"use client";

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Lock,
  ChevronDown,
  Plus,
  History,
  Edit3,
  Search,
  DollarSign,
  Globe,
  CheckCircle2,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { accountDefaultsService } from "@/services/account-defaults";
import { currenciesService, type CurrencyCatalogItem } from "@/services/currencies";
import { useEffectivePermissions } from '@/hooks/use-effective-permissions';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import { settingsFill } from '@/lib/settings-i18n';

// The actions menu is portalled to the body, so its width lives here and is used both for the
// element and for the offset that mirrors it to the end edge when the section is RTL.
const MENU_WIDTH = 220;

export default function CurrencyPage() {
  // Both saving the company currency and adding a custom one need settings.account-defaults:manage.
  const { scopeOf, loaded: permissionsLoaded, error: permissionsError } = useEffectivePermissions();
  const { t, dir } = useSettingsLanguage();
  const canManage = scopeOf('settings.account-defaults', 'manage') !== 'none';
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  // The currency code is the only stored identity. Names are display strings from the catalog, so
  // resolving a name back to a code fails as soon as the catalog arrives late or a label changes,
  // and the save path answered that failure with a silent USD substitution.
  const [selectedCode, setSelectedCode] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>('May 11, 2026');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Server catalog: shipped standard currencies plus the workspace's custom ones.
  const [currencies, setCurrencies] = useState<CurrencyCatalogItem[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [addCode, setAddCode] = useState('');
  const [addName, setAddName] = useState('');
  const [addSymbol, setAddSymbol] = useState('');
  const [addSaving, setAddSaving] = useState(false);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // The catalog labels are proper names from the server, so only the failure text is localized.
  useEffect(() => {
    let cancelled = false;
    currenciesService.list()
      .then((catalog) => { if (!cancelled) setCurrencies(catalog); })
      .catch((err) => {
        if (!cancelled) toast.error(err instanceof Error ? err.message : t('currency.catalogFailed'));
      });
    return () => { cancelled = true };
  }, [t]);

  useEffect(() => {
    let cancelled = false;
    accountDefaultsService.get()
      .then((data) => {
        if (cancelled) return;
        if (data.currency) {
          // Keep the code as served. The catalog may still be in flight, and the label is derived at
          // render time instead of being frozen from whatever had arrived by then.
          setCompanyCode(data.currency)
          setSelectedCode(data.currency)
        }
      })
      .catch((err) => {
        if (!cancelled) toast.error(err instanceof Error ? err.message : t('currency.companyFailed'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      });
    return () => { cancelled = true };
  }, [t]);

  const handleAddCurrency = async () => {
    setAddSaving(true);
    try {
      const added = await currenciesService.add(addCode.trim().toUpperCase(), addName.trim(), addSymbol.trim());
      setCurrencies(prev => [...prev, added]);
      toast.success(settingsFill(t('currency.added'), { code: added.code }));
      setAddOpen(false);
      setAddCode(''); setAddName(''); setAddSymbol('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('currency.addFailed'));
    } finally {
      setAddSaving(false);
    }
  };

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const companyItem = currencies.find(c => c.code === companyCode) ?? null;
  const selectedItem = currencies.find(c => c.code === selectedCode) ?? null;
  // Until the catalog names a code, the code itself is the honest label; nothing is swapped for USD.
  const companyLabel = companyItem?.name ?? (companyCode || t('currency.noCurrencySaved'));
  const currentCurrencyData = companyItem ?? { code: companyCode, name: companyLabel, symbol: '' };

  const filteredCurrencies = currencies.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleMenu = () => {
    if (!menuOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom,
        // A portalled menu keeps physical coordinates, so the RTL offset is computed from the end edge.
        left: dir === 'rtl' ? Math.max(rect.right - MENU_WIDTH, 8) : rect.left,
      });
    }
    setMenuOpen(!menuOpen);
  };

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node) && 
          buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const menuContent = menuOpen && (
    <div 
      ref={menuRef}
      dir={dir}
      style={{ 
        position: 'fixed', 
        top: menuPos.top + 4, 
        left: menuPos.left,
        width: MENU_WIDTH,
        zIndex: 99999 
      }}
      className="bg-background border border-border rounded-lg shadow-xl py-2 animate-in fade-in zoom-in-95 duration-150"
    >
      <button
        onClick={() => { setHistoryOpen(true); setMenuOpen(false); }}
        className="w-full flex items-center gap-2 px-4 py-2.5 text-[13px] text-foreground hover:bg-[var(--color-hs-light-bg)] transition-colors text-start"
      >
        <History className="h-3.5 w-3.5 text-muted-foreground" />
        {t('currency.historyMenu')}
      </button>
      <button
        onClick={() => { setEditOpen(true); setMenuOpen(false); }}
        className="w-full flex items-center gap-2 px-4 py-2.5 text-[13px] text-foreground hover:bg-[var(--color-hs-light-bg)] transition-colors text-start"
      >
        <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
        {t('currency.editMenu')}
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="pb-2">
        <p className="text-[14px] text-muted-foreground">
          {t('currency.subtitle')}
        </p>
        {permissionsError && (
          <p role="status" className="text-[13px] text-muted-foreground">
            {t('currency.permissionsUnknown')}
          </p>
        )}
        {permissionsLoaded && !canManage && (
          <p className="text-[13px] text-muted-foreground">{t('currency.readOnly')}</p>
        )}
      </div>

      <Card className="border-border shadow-sm overflow-hidden">
        <CardHeader className="bg-[var(--color-hs-page-bg)] border-b border-border py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[var(--color-hs-blue)]" />
              <CardTitle className="text-[15px] font-bold text-foreground">{t('currency.availableTitle')}</CardTitle>
            </div>
            <Button size="sm" className="h-8 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-[12px] gap-1.5"
              onClick={() => setAddOpen(true)} disabled={!permissionsLoaded || !canManage}>
              <Plus className="h-3.5 w-3.5" /> {t('currency.addCurrency')}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse text-foreground">
              <thead>
                <tr className="bg-muted/80 backdrop-blur-sm border-b border-border-light">
                  <th scope="col" className="py-4 px-6 text-[11px] font-bold text-muted-foreground uppercase tracking-wider w-[40%]">{t('currency.col.name')}</th>
                   <th scope="col" className="py-4 px-6 text-[11px] font-bold text-muted-foreground uppercase tracking-wider text-end">{t('currency.col.rate')}</th>
                   <th scope="col" className="py-4 px-6 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{t('currency.col.example')}</th>
                   <th scope="col" className="py-4 px-6 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{t('currency.col.status')}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border-light hover:bg-[var(--color-hs-light-bg)] transition-colors">
                  <td className="py-5 px-6">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-[var(--color-hs-border-light)] flex items-center justify-center text-[var(--color-hs-blue)]">
                        <DollarSign className="h-5 w-5" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[14px] font-bold text-foreground">{companyLabel}</span>
                        <span className="text-[11px] text-muted-foreground font-medium uppercase tracking-tight">{t('currency.systemDefault')}</span>
                      </div>
                      <Button
                        ref={buttonRef}
                        variant="outline"
                        size="sm"
                        onClick={toggleMenu}
                        className={`h-8 px-3 text-[12px] font-bold border-border gap-1.5 ms-2 ${menuOpen ? 'bg-[var(--color-hs-page-bg)] border-[var(--color-hs-blue)] text-[var(--color-hs-blue)]' : ''}`}
                      >
                        {t('currency.actions')} <ChevronDown className={`h-3.5 w-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
                      </Button>
                    </div>
                  </td>
                  <td className="py-5 px-6 text-end">
                    <span className="text-[13px] font-mono font-bold text-foreground">1.0000</span>
                  </td>
                  <td className="py-5 px-6">
                    <span className="text-[13px] font-medium text-foreground bg-[var(--color-hs-page-bg)] px-3 py-1 rounded border border-border-light">
                      {currentCurrencyData.symbol}123,456.78
                    </span>
                  </td>
                  <td className="py-5 px-6">
                    <Badge className="bg-status-success-light text-status-success border-status-success/20 text-[10px] h-6 flex items-center gap-1.5 w-fit">
                      <CheckCircle2 className="h-3 w-3" /> {t('currency.active')}
                    </Badge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3 p-4 bg-[var(--color-hs-page-bg)] rounded-lg border border-border">
        <AlertCircle className="h-5 w-5 text-[var(--color-hs-blue)]" />
        <p className="text-[13px] text-foreground leading-relaxed">
          {t('currency.notice')}{' '}
          <button className="ms-1 font-bold text-[var(--color-hs-blue)] hover:underline">{t('currency.noticeLink')}</button>
        </p>
      </div>

      {/* Currency History Panel */}
      {historyOpen && (
        <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
          <SheetContent dir={dir} side="right" className="w-full max-w-[600px] p-0" showCloseButton={false}>
            <SheetTitle className="sr-only">{settingsFill(t('currency.historyTitle'), { name: companyLabel })}</SheetTitle>
            <div className="flex items-center justify-between p-8 border-b border-border-light">
              <div>
                <h2 className="text-[20px] font-bold text-foreground">{settingsFill(t('currency.historyTitle'), { name: companyLabel })}</h2>
                <p className="text-[13px] text-muted-foreground mt-1">{t('currency.historySubtitle')}</p>
              </div>
              <button onClick={() => setHistoryOpen(false)} className="h-10 w-10 flex items-center justify-center hover:bg-[var(--color-hs-light-bg)] rounded-full transition-colors text-muted-foreground">
                <span className="text-[28px] leading-none">×</span>
              </button>
            </div>
            <div className="p-8 flex-1 overflow-y-auto">
              <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full text-start border-collapse text-foreground">
                  <thead>
                    <tr className="bg-muted/80 backdrop-blur-sm border-b border-border">
                      <th scope="col" className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{t('currency.historyChange')}</th>
                      <th scope="col" className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{t('currency.historyDate')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.length > 0 ? (
                      history.map((item, idx) => (
                        <tr key={idx} className="border-b border-border-light last:border-b-0 hover:bg-[var(--color-hs-light-bg)]">
                          <td className="py-4 px-4 text-[13px] text-foreground font-medium">{item.status}</td>
                          <td className="py-4 px-4 text-[13px] text-muted-foreground">{item.date}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={2} className="py-16 text-center text-[13px] text-muted-foreground">
                          <History className="h-8 w-8 mx-auto mb-3 opacity-20" />
                          {t('currency.historyEmpty')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      )}

      {/* Edit Company Currency Modal */}
      {editOpen && (
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent dir={dir} className="sm:max-w-[500px] p-0" showCloseButton={false}>
            <DialogTitle className="sr-only">{t('currency.editTitle')}</DialogTitle>
            <div className="flex items-center justify-between p-6 border-b border-border-light">
              <h2 className="text-[18px] font-bold text-foreground">{t('currency.editTitle')}</h2>
              <button onClick={() => setEditOpen(false)} className="h-8 w-8 flex items-center justify-center hover:bg-[var(--color-hs-light-bg)] rounded-full transition-colors text-muted-foreground">
                <span className="text-[24px] leading-none">×</span>
              </button>
            </div>
            <div className="p-8 space-y-6 overflow-visible">
              <div className="space-y-3 overflow-visible">
                <Label className="text-[14px] font-bold text-foreground">{t('currency.selectCurrency')}</Label>
                
                <div className="relative overflow-visible">
                  <Button
                    variant="outline"
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className={`w-full flex items-center justify-between h-11 px-4 bg-background border text-[14px] font-medium text-foreground ${
                      dropdownOpen ? 'border-[var(--color-hs-blue)] ring-2 ring-primary/10' : 'border-border'
                    }`}
                  >
                    <span>{selectedItem?.name ?? (selectedCode || t('currency.selectPlaceholder'))}</span>
                    <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                  </Button>

                  {dropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-2 bg-background border border-border rounded-lg shadow-2xl z-[100002] flex flex-col animate-in fade-in slide-in-from-top-2 duration-200">
                      <div className="p-3 border-b border-border-light">
                        <div className="relative">
                          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            autoFocus
                            aria-label={t('currency.searchPlaceholder')}
                            placeholder={t('currency.searchPlaceholder')}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="ps-9 h-10 border-border focus:ring-primary rounded-full"
                          />
                        </div>
                      </div>

                      <div className="max-h-[250px] overflow-y-auto py-1 custom-scrollbar">
                        {filteredCurrencies.length > 0 ? (
                          filteredCurrencies.map((c) => (
                            <button
                              key={c.code}
                              onClick={() => {
                                setSelectedCode(c.code);
                                setDropdownOpen(false);
                                setSearchQuery('');
                              }}
                              className={`w-full text-start px-5 py-3 text-[14px] hover:bg-[var(--color-hs-light-bg)] transition-colors ${
                                selectedCode === c.code ? 'bg-[var(--color-hs-page-bg)] font-bold text-[var(--color-hs-blue)]' : 'text-foreground'
                              }`}
                            >
                              {c.name}
                            </button>
                          ))
                        ) : (
                          <div className="px-5 py-8 text-[13px] text-muted-foreground text-center italic">
                            {settingsFill(t('currency.searchEmpty'), { query: searchQuery })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-6 border-t border-border-light">
                <Button
                  onClick={async () => {
                    const target = currencies.find(c => c.code === selectedCode)
                    if (!target) {
                      // Refuse rather than substitute: the previous fallback wrote USD whenever the
                      // selection could not be resolved against the catalog.
                      toast.error(t('currency.selectBeforeSaving'));
                      return;
                    }
                    setSaving(true)
                    try {
                      // The PUT replaces the whole defaults bundle; fetch it first so the
                      // General and User Defaults tabs keep their saved values.
                      const current = await accountDefaultsService.get()
                      await accountDefaultsService.update({ ...current, currency: target.code })
                      const newEntry = {
                        status: settingsFill(t('currency.historyStatus'), { name: target.name }),
                        date: new Date().toLocaleString()
                      };
                      setHistory(prev => [newEntry, ...prev]);
                      setCompanyCode(target.code);
                      toast.success(t('currency.updated'));
                      setEditOpen(false);
                    } catch (err: unknown) {
                      toast.error(err instanceof Error ? err.message : t('currency.unknownError'));
                    } finally {
                      setSaving(false)
                    }
                  }}
                  disabled={saving || !selectedItem || !permissionsLoaded || !canManage}
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-bold h-11"
                >
                  {saving ? <><Loader2 className="h-4 w-4 me-2 animate-spin" />{t('common.saving')}</> : t('common.saveChanges')}
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => setEditOpen(false)}
                  className="flex-1 h-11 border-border text-foreground font-bold"
                >
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {mounted && (
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogContent dir={dir} className="max-w-md">
            <DialogTitle>{t('currency.addTitle')}</DialogTitle>
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="currency-code">{t('currency.addCode')}</Label>
                <Input
                  id="currency-code"
                  value={addCode}
                  onChange={(e) => setAddCode(e.target.value.toUpperCase())}
                  placeholder={t('currency.addCodePlaceholder')}
                  // A currency code is Latin text and stays left to right even inside an RTL section.
                  dir="ltr"
                  maxLength={3}
                />
                <p className="text-[11px] text-muted-foreground">{t('currency.addCodeHint')}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="currency-name">{t('currency.addName')}</Label>
                <Input
                  id="currency-name"
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder={t('currency.addNamePlaceholder')}
                  maxLength={100}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="currency-symbol">{t('currency.addSymbol')}</Label>
                <Input
                  id="currency-symbol"
                  value={addSymbol}
                  onChange={(e) => setAddSymbol(e.target.value)}
                  placeholder={t('currency.addSymbolPlaceholder')}
                  maxLength={10}
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <Button
                  onClick={handleAddCurrency}
                  disabled={addSaving || !addCode.trim() || !addName.trim() || !addSymbol.trim()}
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-bold h-11"
                >
                  {addSaving ? <><Loader2 className="h-4 w-4 me-2 animate-spin" />{t('common.saving')}</> : t('currency.addCurrency')}
                </Button>
                <Button variant="outline" onClick={() => setAddOpen(false)} className="flex-1 h-11 border-border text-foreground font-bold">
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {mounted && typeof document !== 'undefined' && createPortal(menuContent, document.body)}
    </div>
  );
}


