"use client";

import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell, Mail, Globe, Monitor, Search,
  ChevronRight, Info, ExternalLink, Loader2
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { api } from '@/lib/api';
import { SettingsPageHeader } from '@/components/settings/SettingsPageHeader';
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import type { SettingsKey } from '@/lib/settings-i18n';

// Topic and sub-topic names are saved with the user's preferences, so they stay the stable ids and
// only the rendered label is translated. A name this catalogue does not know renders as stored.
const TOPIC_KEYS: Record<string, SettingsKey> = {
  'Audit Logs': 'notifications.topic.auditLogs',
  Auth: 'notifications.topic.auth',
  Comments: 'notifications.topic.comments',
  'Contacts and companies': 'notifications.topic.contactsCompanies',
  'Data Restore': 'notifications.topic.dataRestore',
  Deals: 'notifications.topic.deals',
  General: 'notifications.topic.general',
  Leads: 'notifications.topic.leads',
  Security: 'notifications.topic.security',
};

const SUB_KEYS: Record<string, { name: SettingsKey; desc: SettingsKey }> = {
  'Failed logins': { name: 'notifications.sub.failedLogins.name', desc: 'notifications.sub.failedLogins.desc' },
  'Multiple Exports': { name: 'notifications.sub.multipleExports.name', desc: 'notifications.sub.multipleExports.desc' },
  'Password Deprecation Alert': { name: 'notifications.sub.passwordDeprecation.name', desc: 'notifications.sub.passwordDeprecation.desc' },
  'Upcoming Password Deprecation Reminder': { name: 'notifications.sub.passwordDeprecationReminder.name', desc: 'notifications.sub.passwordDeprecationReminder.desc' },
  "Comments on activity you're involved in": { name: 'notifications.sub.involvementComments.name', desc: 'notifications.sub.involvementComments.desc' },
  "Comments you're mentioned in": { name: 'notifications.sub.mentionComments.name', desc: 'notifications.sub.mentionComments.desc' },
  'Company assigned to you': { name: 'notifications.sub.companyAssigned.name', desc: 'notifications.sub.companyAssigned.desc' },
  'Contact assigned to you': { name: 'notifications.sub.contactAssigned.name', desc: 'notifications.sub.contactAssigned.desc' },
  "You're mentioned on a company record": { name: 'notifications.sub.companyMention.name', desc: 'notifications.sub.companyMention.desc' },
  "You're mentioned on a contact record": { name: 'notifications.sub.contactMention.name', desc: 'notifications.sub.contactMention.desc' },
  'Property Revision Status': { name: 'notifications.sub.propertyRevision.name', desc: 'notifications.sub.propertyRevision.desc' },
  'Restore preview failed': { name: 'notifications.sub.restorePreviewFailed.name', desc: 'notifications.sub.restorePreviewFailed.desc' },
  'Restore preview ready': { name: 'notifications.sub.restorePreviewReady.name', desc: 'notifications.sub.restorePreviewReady.desc' },
  'Deal assigned to you': { name: 'notifications.sub.dealAssigned.name', desc: 'notifications.sub.dealAssigned.desc' },
  'Deal stage update': { name: 'notifications.sub.dealStageUpdate.name', desc: 'notifications.sub.dealStageUpdate.desc' },
  "You're mentioned on a deal record": { name: 'notifications.sub.dealMention.name', desc: 'notifications.sub.dealMention.desc' },
  'Activity on record you own or follow': { name: 'notifications.sub.recordActivity.name', desc: 'notifications.sub.recordActivity.desc' },
  'Association added to record you own or follow': { name: 'notifications.sub.recordAssociation.name', desc: 'notifications.sub.recordAssociation.desc' },
  'Document View': { name: 'notifications.sub.documentView.name', desc: 'notifications.sub.documentView.desc' },
  'Document open': { name: 'notifications.sub.documentOpen.name', desc: 'notifications.sub.documentOpen.desc' },
  'Buyer Intent': { name: 'notifications.sub.buyerIntent.name', desc: 'notifications.sub.buyerIntent.desc' },
  'IP Range Updates': { name: 'notifications.sub.ipRangeUpdates.name', desc: 'notifications.sub.ipRangeUpdates.desc' },
  'Inactive Users Deactivation Confirmation': { name: 'notifications.sub.inactiveDeactivation.name', desc: 'notifications.sub.inactiveDeactivation.desc' },
  'Login Alert': { name: 'notifications.sub.loginAlert.name', desc: 'notifications.sub.loginAlert.desc' },
  'Restrict Passwords with Portal Security Settings': { name: 'notifications.sub.restrictPasswords.name', desc: 'notifications.sub.restrictPasswords.desc' },
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const { t } = useSettingsLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serverSnapshot, setServerSnapshot] = useState<{ topics: string; notifications: string }>({ topics: '', notifications: '' });

  const [notificationSettings, setNotificationSettings] = useState({
    email: true,
    bell: true,
    browser: true,
    popup: true
  });

  const [notifications, setNotifications] = useState({
    newLeads: true,
    taskReminders: true,
    weeklyDigest: false,
    browserAlerts: true
  });

  const [expandedTopics, setExpandedTopics] = useState<string[]>(['Blog', 'CRM', 'Calling']);
  const [searchTerm, setSearchTerm] = useState('');

  const [topics, setTopics] = useState<any[]>([
    { 
      name: 'Audit Logs', 
      channels: { popup: null, browser: null, bell: null, email: false },
      subTopics: [
        { name: 'Failed logins', desc: "Get notified when there are multiple failed login attempts.", channels: { popup: null, browser: null, bell: null, email: false } },
        { name: 'Multiple Exports', desc: "Get notified when there are multiple exports.", channels: { popup: null, browser: null, bell: null, email: false } }
      ]
    },
    { 
      name: 'Auth', 
      channels: { popup: false, browser: false, bell: false, email: true },
      subTopics: [
        { name: 'Password Deprecation Alert', desc: "Get notified once your password is deleted", channels: { popup: false, browser: false, bell: false, email: true } },
        { name: 'Upcoming Password Deprecation Reminder', desc: "Get notified if your password will be deprecated in 7 days", channels: { popup: false, browser: false, bell: false, email: true } }
      ]
    },
    { 
      name: 'Comments', 
      channels: { popup: false, browser: false, bell: null, email: true },
      subTopics: [
        { name: 'Comments on activity you\'re involved in', desc: "Get notified when there's a new comment on an activity you own, commented on, or were mentioned in.", channels: { popup: false, browser: false, bell: false, email: true } },
        { name: 'Comments you\'re mentioned in', desc: "Get notified when a teammate @mentions you in a comment.", channels: { popup: false, browser: false, bell: true, email: true } }
      ]
    },
    { 
      name: 'Contacts and companies', 
      channels: { popup: null, browser: null, bell: null, email: true },
      subTopics: [
        { name: 'Company assigned to you', desc: "Get notified when a company is assigned to you", channels: { popup: false, browser: false, bell: true, email: false } },
        { name: 'Contact assigned to you', desc: "Get notified when a contact is assigned to you", channels: { popup: false, browser: false, bell: true, email: false } },
        { name: 'You\'re mentioned on a company record', desc: "Get notified when a teammate @mentions you in a note or logged activity on a company record.", channels: { popup: true, browser: true, bell: true, email: true } },
        { name: 'You\'re mentioned on a contact record', desc: "Get notified when a teammate @mentions you in a note or logged activity on a contact record.", channels: { popup: true, browser: true, bell: true, email: true } }
      ]
    },
    { 
      name: 'Data Restore', 
      channels: { popup: false, browser: false, bell: true, email: false },
      subTopics: [
        { name: 'Property Revision Status', desc: "Get notified when a property edit restore has completed.", channels: { popup: false, browser: false, bell: true, email: false } },
        { name: 'Restore preview failed', desc: "Get notified when your restore preview has failed.", channels: { popup: false, browser: false, bell: true, email: false } },
        { name: 'Restore preview ready', desc: "Get notified when your restore preview is ready.", channels: { popup: false, browser: false, bell: true, email: false } }
      ]
    },
    { 
      name: 'Deals', 
      channels: { popup: null, browser: null, bell: null, email: null },
      subTopics: [
        { name: 'Deal assigned to you', desc: "Get notified when a deal is assigned to you", channels: { popup: false, browser: false, bell: false, email: true } },
        { name: 'Deal stage update', desc: "Get notified when a deal you follow moves to a new stage.", channels: { popup: false, browser: false, bell: false, email: false } },
        { name: 'You\'re mentioned on a deal record', desc: "Get notified when a teammate @mentions you in a note or logged activity on a deal record.", channels: { popup: true, browser: true, bell: true, email: true } }
      ]
    },
    { 
      name: 'General', 
      channels: { popup: null, browser: null, bell: false, email: null },
      subTopics: [
        { name: 'Activity on record you own or follow', desc: "Get notified when there's new activity on a record you follow.", channels: { popup: false, browser: false, bell: false, email: false } },
        { name: 'Association added to record you own or follow', desc: "Get notified when a record you follow is associated with another record.", channels: { popup: false, browser: false, bell: false, email: false } },
        { name: 'Document View', desc: "Get notified when someone views a document you sent them.", channels: { popup: false, browser: false, bell: false, email: true } },
        { name: 'Document open', desc: "Get notified when someone opens a document you sent them.", channels: { popup: false, browser: true, bell: 'none', email: 'none' } }
      ]
    },
    { 
      name: 'Leads', 
      channels: { popup: 'none', browser: 'none', bell: 'none', email: true },
      subTopics: [
        { name: 'Buyer Intent', desc: "Get notified by email when companies enter the buyer intent views you configure.", channels: { popup: 'none', browser: 'none', bell: 'none', email: true } }
      ]
    },
    { 
      name: 'Security', 
      channels: { popup: false, browser: false, bell: false, email: null },
      subTopics: [
        { name: 'IP Range Updates', desc: "Get notified when Rootline CRM IP ranges change", channels: { popup: false, browser: false, bell: false, email: false } },
        { name: 'Inactive Users Deactivation Confirmation', desc: "Get notified when inactive users have been deactivated", channels: { popup: false, browser: false, bell: false, email: true } },
        { name: 'Login Alert', desc: "Get an alert whenever a suspicious login occurs on your account.", channels: { popup: 'none', browser: false, bell: 'none', email: false } },
        { name: 'Restrict Passwords with Portal Security Settings', desc: "Get notified when you should restrict Passwords with Portal Security Settings", channels: { popup: false, browser: false, bell: false, email: true } }
      ]
    }
  ]);

  const hasChanges = JSON.stringify(topics) !== serverSnapshot.topics || JSON.stringify(notifications) !== serverSnapshot.notifications;

  const labelFor = (name: string) =>
    TOPIC_KEYS[name] ? t(TOPIC_KEYS[name]) : SUB_KEYS[name] ? t(SUB_KEYS[name].name) : name;
  // Search matches the stored English name and the rendered label, so a topic stays findable in
  // either language regardless of the one the section is shown in.
  const matches = (name: string) => {
    const query = searchTerm.trim().toLowerCase();
    return !query || name.toLowerCase().includes(query) || labelFor(name).toLowerCase().includes(query);
  };

  // Load from Supabase on mount
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const { data: json } = await api.get<{ data: any }>('/settings/notifications');
        if (json?.data?.topic_preferences && Array.isArray(json.data.topic_preferences) && json.data.topic_preferences.length > 0) {
          setTopics(json.data.topic_preferences);
        }
        if (json?.data) {
          setNotifications({
            newLeads: json.data.new_leads ?? true,
            taskReminders: json.data.task_reminders ?? true,
            weeklyDigest: json.data.weekly_digest ?? false,
            browserAlerts: json.data.browser_alerts ?? true,
          });
        }
        setServerSnapshot({
          topics: JSON.stringify(json?.data?.topic_preferences ?? topics),
          notifications: JSON.stringify({
            newLeads: json?.data?.new_leads ?? true,
            taskReminders: json?.data?.task_reminders ?? true,
            weeklyDigest: json?.data?.weekly_digest ?? false,
            browserAlerts: json?.data?.browser_alerts ?? true,
          }),
        });
      } catch {
        setServerSnapshot({ topics: JSON.stringify(topics), notifications: JSON.stringify(notifications) });
      } finally {
        setLoading(false);
      }
    };
    loadPreferences();
  }, []);

  const savePreferences = useCallback(async () => {
    setSaving(true);
    try {
      const { error } = await api.put('/settings/notifications', {
        topic_preferences: topics,
        new_leads: notifications.newLeads,
        task_reminders: notifications.taskReminders,
        weekly_digest: notifications.weeklyDigest,
        browser_alerts: notifications.browserAlerts,
      });
      if (error) {
        toast.error(error || t('notifications.saveFailed'));
        return;
      }
      setServerSnapshot({
        topics: JSON.stringify(topics),
        notifications: JSON.stringify(notifications),
      });
      toast.success(t('notifications.saved'));
    } catch {
      toast.error(t('notifications.saveFailed'));
    } finally {
      setSaving(false);
    }
  }, [topics, notifications, t]);

  const handleCheckboxChange = (topicName: string, channel: string, subTopicName?: string) => {
    setTopics(prevTopics => prevTopics.map(topic => {
      if (topic.name !== topicName) return topic;

      const newTopic = { ...topic };

      if (subTopicName) {
        // Update specific sub-topic
        newTopic.subTopics = topic.subTopics?.map((sub: any) => {
          if (sub.name !== subTopicName) return sub;
          const currentVal = sub.channels[channel as keyof typeof sub.channels];
          if (currentVal === null || currentVal === 'none') return sub;
          return {
            ...sub,
            channels: {
              ...sub.channels,
              [channel]: !currentVal
            }
          };
        }) as any;

        // Sync parent topic state based on all sub-topics
        const subChannels = newTopic.subTopics?.map((s: any) => s.channels[channel as keyof typeof s.channels]).filter((v: any) => v !== null && v !== 'none');
        if (subChannels && subChannels.length > 0) {
          const allChecked = subChannels.every((v: any) => v === true);
          const allUnchecked = subChannels.every((v: any) => v === false);
          
          newTopic.channels = {
            ...newTopic.channels,
            [channel]: allChecked ? true : allUnchecked ? false : 'none' // 'none' represents the Indeterminate dash
          };
        }
      } else {
        // Update parent topic and propagate to all sub-topics
        const currentVal = topic.channels[channel as keyof typeof topic.channels];
        if (currentVal === null || currentVal === 'none') return topic;
        const newVal = currentVal === true ? false : true; // Toggle between true/false, ignoring mixed 'none' state
        
        newTopic.channels = {
          ...topic.channels,
          [channel]: newVal
        };
        newTopic.subTopics = topic.subTopics?.map((sub: any) => {
          const subVal = sub.channels[channel as keyof typeof sub.channels];
          if (subVal === null || subVal === 'none') return sub;
          return {
            ...sub,
            channels: {
              ...sub.channels,
              [channel]: newVal
            }
          };
        }) as any;
      }
      return newTopic;
    }));
  };

  const highlightText = (text: string, query: string) => {
    if (!query) return text;
    const parts = text.split(new RegExp(`(${query})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === query.toLowerCase() ? (
            <mark key={i} className="bg-status-warning/10 text-foreground p-0">{part}</mark>
          ) : (
            part
          )
        )}
      </span>
    );
  };

  const toggleTopic = (name: string) => {
    setExpandedTopics(prev =>
      prev.includes(name) ? prev.filter(t => t !== name) : [...prev, name]
    );
  };

  const handleNotificationSave = () => {
    savePreferences();
  };

  if (loading) {
    return (
      <div className="space-y-12 animate-pulse">
        <div className="h-4 bg-muted rounded w-1/2 -mt-4"></div>
        <section>
          <div className="h-6 bg-muted rounded w-1/3 mb-2"></div>
          <div className="h-4 bg-muted rounded w-1/4 mb-6"></div>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-muted rounded"></div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <SettingsPageHeader
        title={t('notifications.title')}
        subtitle={t('notifications.subtitle')}
      />

      {/* How you get notified */}
      <section>
        <h2 className="text-lg font-bold text-foreground mb-1">{t('notifications.howTitle')}</h2>
        <p className="text-sm text-muted-foreground mb-6">{t('notifications.howDesc')}</p>

        {/* Browser Alert */}
        <div className="bg-status-warning/10 border border-status-warning/30 p-4 rounded-xs flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <span className="text-sm font-bold text-foreground">{t('notifications.browserAllowTitle')}</span>
            <span className="text-sm text-foreground">{t('notifications.browserAllowDesc')}</span>
          </div>
          <button className="px-4 py-1.5 bg-background border border-border rounded-xs text-sm font-bold text-foreground hover:bg-accent">
            {t('notifications.allowButton')}
          </button>
        </div>

        {/* Notification Channels */}
        <div className="space-y-6 mb-8">
          {[
            { id: 'email', titleKey: 'notifications.channel.email', descKey: 'notifications.channel.emailDesc' },
            { id: 'bell', titleKey: 'notifications.channel.bell', descKey: 'notifications.channel.bellDesc' },
            { id: 'browser', titleKey: 'notifications.channel.browser', descKey: 'notifications.channel.browserDesc' },
            { id: 'popup', titleKey: 'notifications.channel.popup', descKey: 'notifications.channel.popupDesc' }
          ].map((channel) => (
            <div key={channel.id} className="flex items-start gap-4">
              <Switch 
                checked={notificationSettings[channel.id as keyof typeof notificationSettings]} 
                onCheckedChange={() => setNotificationSettings(prev => ({ ...prev, [channel.id]: !prev[channel.id as keyof typeof notificationSettings] }))} 
              />
              <div>
                <div className="text-sm font-bold text-foreground">{t(channel.titleKey as SettingsKey)}</div>
                <p className="text-xs text-muted-foreground mt-0.5">{t(channel.descKey as SettingsKey)}</p>
              </div>
            </div>
          ))}
        </div>
</section>

      {/* Email Notifications */}
      <section className="pt-8 border-t border-border">
        <h2 className="text-lg font-bold text-foreground mb-1">{t('notifications.emailTitle')}</h2>
        <p className="text-sm text-muted-foreground mb-6">{t('notifications.emailDesc')}</p>

        <Card className="border-border shadow-sm">
          <CardContent className="space-y-0">
            <div className="flex items-center justify-between py-5 border-b border-border">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">{t('notifications.newLeads')}</p>
                <p className="text-xs text-muted-foreground">{t('notifications.newLeadsDesc')}</p>
              </div>
              <Switch 
                checked={notifications.newLeads}
                onCheckedChange={(checked) => setNotifications(prev => ({ ...prev, newLeads: checked }))}
                className="data-[state=checked]:bg-primary" 
              />
            </div>
            <div className="flex items-center justify-between py-5 border-b border-border">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">{t('notifications.taskReminders')}</p>
                <p className="text-xs text-muted-foreground">{t('notifications.taskRemindersDesc')}</p>
              </div>
              <Switch 
                checked={notifications.taskReminders}
                onCheckedChange={(checked) => setNotifications(prev => ({ ...prev, taskReminders: checked }))}
                className="data-[state=checked]:bg-primary" 
              />
            </div>
            <div className="flex items-center justify-between py-5">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">{t('notifications.weeklyDigest')}</p>
                <p className="text-xs text-muted-foreground">{t('notifications.weeklyDigestDesc')}</p>
              </div>
              <Switch 
                checked={notifications.weeklyDigest}
                onCheckedChange={(checked) => setNotifications(prev => ({ ...prev, weeklyDigest: checked }))}
                className="data-[state=checked]:bg-primary" 
              />
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Desktop Notifications */}
      <section className="pt-8 border-t border-border">
        <h2 className="text-lg font-bold text-foreground mb-1">{t('notifications.desktopTitle')}</h2>
        <p className="text-sm text-muted-foreground mb-6">{t('notifications.desktopDesc')}</p>

        <Card className="border-border shadow-sm">
          <CardContent>
            <div className="flex items-center justify-between py-1">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">{t('notifications.browserAlerts')}</p>
                <p className="text-xs text-muted-foreground">{t('notifications.browserAlertsDesc')}</p>
              </div>
              <Switch 
                checked={notifications.browserAlerts}
                onCheckedChange={(checked) => setNotifications(prev => ({ ...prev, browserAlerts: checked }))}
                className="data-[state=checked]:bg-primary" 
              />
            </div>
          </CardContent>
        </Card>
      </section>

      {/* What you get notified about */}
      <section className="pt-8 border-t border-border">
        <h2 className="text-lg font-bold text-foreground mb-1">{t('notifications.topicsTitle')}</h2>
        <p className="text-sm text-muted-foreground mb-6">{t('notifications.topicsDesc')}</p>

        {/* Search Bar */}
        <div className="bg-muted/50 p-6 rounded-xs mb-8">
          <div className="relative">
            <Search className="absolute start-4 top-3 w-5 h-5 text-muted-foreground/60" />
            <input 
              type="text" 
              placeholder={t('notifications.searchPlaceholder')}
              aria-label={t('notifications.searchLabel')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full ps-12 pe-4 py-3 bg-background border border-border rounded-xs text-sm focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Topic Controls */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex gap-4">
            <button 
              onClick={() => setExpandedTopics([])}
              className="text-primary text-sm font-bold hover:underline"
            >
              {t('notifications.collapseAll')}
            </button>
            <button 
              onClick={() => setTopics((prev: any[]) => prev.map(t => ({
                ...t,
                channels: Object.fromEntries(Object.entries(t.channels).map(([k, v]) => [k, v === true ? false : v])) as any,
                subTopics: t.subTopics?.map((s: any) => ({
                  ...s,
                  channels: Object.fromEntries(Object.entries(s.channels).map(([k, v]) => [k, v === true ? false : v])) as any
                }))
              })) as any)}
              className="text-primary text-sm font-bold hover:underline inline-flex items-center gap-1"
            >
              {t('notifications.turnOffAll')}
              <Info className="w-4 h-4" />
            </button>
          </div>
          <div className="flex gap-6 pe-8">
            <div className="flex flex-col items-center gap-1 group">
              <Monitor className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
              <span className="text-xs font-bold text-foreground">{t('notifications.channel.popup')}</span>
              <div className="mt-1">
                <Checkbox 
                  value={
                    topics.every(t => t.channels.popup === true || t.channels.popup === null || t.channels.popup === 'none') 
                      ? true 
                      : topics.every(t => t.channels.popup === false || t.channels.popup === null || t.channels.popup === 'none') 
                        ? false 
                        : 'none' // Use 'none' as indeterminate visual
                  } 
                  onChange={() => {
                    const allEnabled = topics.every(t => t.channels.popup === true || t.channels.popup === null || t.channels.popup === 'none');
                    setTopics((prev: any[]) => prev.map(t => ({
                      ...t,
                      channels: { ...t.channels, popup: t.channels.popup === null || t.channels.popup === 'none' ? t.channels.popup : !allEnabled } as any,
                      subTopics: t.subTopics?.map((s: any) => ({
                        ...s,
                        channels: { ...s.channels, popup: s.channels.popup === null || s.channels.popup === 'none' ? s.channels.popup : !allEnabled } as any
                      }))
                    })) as any);
                  }}
                />
              </div>
            </div>
            <div className="flex flex-col items-center gap-1 group">
              <Globe className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
              <span className="text-xs font-bold text-foreground">{t('notifications.channel.browser')}</span>
              <div className="mt-1">
                <Checkbox 
                  value={
                    topics.every(t => t.channels.browser === true || t.channels.browser === null || t.channels.browser === 'none') 
                      ? true 
                      : topics.every(t => t.channels.browser === false || t.channels.browser === null || t.channels.browser === 'none') 
                        ? false 
                        : 'none'
                  } 
                  onChange={() => {
                    const allEnabled = topics.every(t => t.channels.browser === true || t.channels.browser === null || t.channels.browser === 'none');
                    setTopics((prev: any[]) => prev.map(t => ({
                      ...t,
                      channels: { ...t.channels, browser: t.channels.browser === null || t.channels.browser === 'none' ? t.channels.browser : !allEnabled } as any,
                      subTopics: t.subTopics?.map((s: any) => ({
                        ...s,
                        channels: { ...s.channels, browser: s.channels.browser === null || s.channels.browser === 'none' ? s.channels.browser : !allEnabled } as any
                      }))
                    })) as any);
                  }}
                />
              </div>
            </div>
            <div className="flex flex-col items-center gap-1 group">
              <Bell className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
              <span className="text-xs font-bold text-foreground">{t('notifications.channel.bell')}</span>
              <div className="mt-1">
                <Checkbox 
                  value={
                    topics.every(t => t.channels.bell === true || t.channels.bell === null || t.channels.bell === 'none') 
                      ? true 
                      : topics.every(t => t.channels.bell === false || t.channels.bell === null || t.channels.bell === 'none') 
                        ? false 
                        : 'none'
                  } 
                  onChange={() => {
                    const allEnabled = topics.every(t => t.channels.bell === true || t.channels.bell === null || t.channels.bell === 'none');
                    setTopics((prev: any[]) => prev.map(t => ({
                      ...t,
                      channels: { ...t.channels, bell: t.channels.bell === null || t.channels.bell === 'none' ? t.channels.bell : !allEnabled } as any,
                      subTopics: t.subTopics?.map((s: any) => ({
                        ...s,
                        channels: { ...s.channels, bell: s.channels.bell === null || s.channels.bell === 'none' ? s.channels.bell : !allEnabled } as any
                      }))
                    })) as any);
                  }}
                />
              </div>
            </div>
            <div className="flex flex-col items-center gap-1 group">
              <Mail className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
              <span className="text-xs font-bold text-foreground">{t('notifications.channel.email')}</span>
              <div className="mt-1">
                <Checkbox 
                  value={
                    topics.every(t => t.channels.email === true || t.channels.email === null || t.channels.email === 'none') 
                      ? true 
                      : topics.every(t => t.channels.email === false || t.channels.email === null || t.channels.email === 'none') 
                        ? false 
                        : 'none'
                  } 
                  onChange={() => {
                    const allEnabled = topics.every(t => t.channels.email === true || t.channels.email === null || t.channels.email === 'none');
                    setTopics((prev: any[]) => prev.map(t => ({
                      ...t,
                      channels: { ...t.channels, email: t.channels.email === null || t.channels.email === 'none' ? t.channels.email : !allEnabled } as any,
                      subTopics: t.subTopics?.map((s: any) => ({
                        ...s,
                        channels: { ...s.channels, email: s.channels.email === null || s.channels.email === 'none' ? s.channels.email : !allEnabled } as any
                      }))
                    })) as any);
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Topics Matrix */}
        <div className="space-y-2">
          {topics.filter(topic =>
            matches(topic.name) ||
            topic.subTopics?.some((st: any) => matches(st.name))
          ).map((topic) => (
            <div key={topic.name} className="border border-border rounded-xs overflow-hidden">
              <div 
                className={`flex items-center justify-between p-4 cursor-pointer hover:bg-accent transition-colors ${
                  expandedTopics.includes(topic.name) ? 'bg-muted/50' : 'bg-background'
                }`}
                onClick={() => toggleTopic(topic.name)}
              >
                <div className="flex items-center gap-2">
                  <ChevronRight className={`w-4 h-4 text-muted-foreground/60 transition-transform ${
                    expandedTopics.includes(topic.name) ? 'rotate-90' : 'rtl:rotate-180'
                  }`} />
                  <span className="text-sm font-bold text-foreground">{highlightText(labelFor(topic.name), searchTerm)}</span>
                </div>
                <div className="flex items-center gap-12">
                   <div className="flex gap-10 pe-4">
                     <Checkbox value={topic.channels.popup} onChange={() => handleCheckboxChange(topic.name, 'popup')} />
                     <Checkbox value={topic.channels.browser} onChange={() => handleCheckboxChange(topic.name, 'browser')} />
                     <Checkbox value={topic.channels.bell} onChange={() => handleCheckboxChange(topic.name, 'bell')} />
                     <Checkbox value={topic.channels.email} onChange={() => handleCheckboxChange(topic.name, 'email')} />
                  </div>
                </div>
              </div>
              {expandedTopics.includes(topic.name) && (
                <div className="bg-background border-t border-border">
                  {topic.subTopics?.map((sub: any, sIdx: number) => (
                    <div key={sIdx} className="flex items-center justify-between p-4 border-b border-border last:border-b-0 hover:bg-accent transition-colors ps-12">
                      <div className="max-w-[400px]">
                        <div className="text-sm font-medium text-foreground">{highlightText(labelFor(sub.name), searchTerm)}</div>
                        <p className="text-xs text-muted-foreground mt-0.5">{SUB_KEYS[sub.name] ? t(SUB_KEYS[sub.name].desc) : sub.desc}</p>
                      </div>
                      <div className="flex items-center gap-12">
                        <div className="flex gap-10 pe-4">
                          <Checkbox value={sub.channels.popup} onChange={() => handleCheckboxChange(topic.name, 'popup', sub.name)} />
                          <Checkbox value={sub.channels.browser} onChange={() => handleCheckboxChange(topic.name, 'browser', sub.name)} />
                          <Checkbox value={sub.channels.bell} onChange={() => handleCheckboxChange(topic.name, 'bell', sub.name)} />
                          <Checkbox value={sub.channels.email} onChange={() => handleCheckboxChange(topic.name, 'email', sub.name)} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ── SAVE BUTTON ── */}
      <div className="flex justify-end gap-3 pt-4">
        {hasChanges && (
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const { data: json } = await api.get<{ data: any }>('/settings/notifications');
                if (json?.data?.topic_preferences && Array.isArray(json.data.topic_preferences) && json.data.topic_preferences.length > 0) {
                  setTopics(json.data.topic_preferences);
                } else {
                  setTopics(JSON.parse(serverSnapshot.topics));
                }
                if (json?.data) {
                  setNotifications({
                    newLeads: json.data.new_leads ?? true,
                    taskReminders: json.data.task_reminders ?? true,
                    weeklyDigest: json.data.weekly_digest ?? false,
                    browserAlerts: json.data.browser_alerts ?? true,
                  });
                } else {
                  setNotifications(JSON.parse(serverSnapshot.notifications));
                }
              } catch {
                setTopics(JSON.parse(serverSnapshot.topics));
                setNotifications(JSON.parse(serverSnapshot.notifications));
              }
            }}
            className="border-border text-foreground font-semibold"
          >
            {t('common.discard')}
          </Button>
        )}
        <Button
          onClick={handleNotificationSave}
          disabled={saving}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          {t('common.saveChanges')}
        </Button>
      </div>
    </div>
  );
}

const Checkbox = ({ value, onChange }: { value: boolean | null | 'none'; onChange?: () => void }) => {
  const isEditable = value !== null;
  
  if (!isEditable) {
    return (
      <div className="w-10 h-8 flex items-center justify-center text-border font-medium tracking-tighter">
        --
      </div>
    );
  }

  return (
    <div 
      onClick={(e) => {
        e.stopPropagation();
        if (onChange) {
          onChange();
        }
      }}
      className="w-10 h-8 flex items-center justify-center cursor-pointer group/cb"
    >
      <div 
        className={`w-4 h-4 border rounded-[2px] flex items-center justify-center transition-all duration-200 ${
          value === 'none'
            ? 'bg-background border-muted-foreground group-hover/cb:border-foreground group-hover/cb:bg-muted/50'
            : value 
              ? 'bg-background border-foreground shadow-sm' 
              : 'bg-background border-muted-foreground group-hover/cb:border-foreground group-hover/cb:bg-muted/50'
        }`}
      >
        {value === true && (
          <svg viewBox="0 0 24 24" className="w-3 h-3 text-foreground" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        )}
        {value === 'none' && (
          <div className="w-2.5 h-0.5 bg-foreground rounded-full"></div>
        )}
      </div>
    </div>
  );
};
