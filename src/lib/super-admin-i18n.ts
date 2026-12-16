import { serviceErrorText } from '@/lib/service-error'
import type { ServiceError } from '@/lib/types/crm'

export type SuperAdminDir = 'ltr' | 'rtl'

const en = {
  // Common
  'common.retry': 'Retry',
  'common.reload': 'Reload',
  'common.cancel': 'Cancel',
  'common.saveChanges': 'Save changes',
  'common.saving': 'Saving...',
  'common.create': 'Create',
  'common.creating': 'Creating...',
  'common.edit': 'Edit',
  'common.view': 'View',
  'common.delete': 'Delete',
  'common.add': 'Add',
  'common.clear': 'Clear',
  'common.clearFilters': 'Clear filters',
  'common.all': 'All',
  'common.none': 'None',
  'common.close': 'Close',
  'common.done': 'Done',
  'common.copy': 'Copy',
  'common.copied': 'Copied',
  'common.loading': 'Loading...',
  'common.loadFailed': 'Unable to load platform data.',
  'common.saveFailed': 'Unable to save changes.',
  'common.unexpectedError': 'An unexpected error occurred.',
  'common.unavailable': 'Unavailable',
  'common.notAvailableReason': 'Not enabled in this environment',
  'common.never': 'Never',
  'common.optional': 'Optional',
  'common.required': 'Required',
  'common.searchPlaceholder': 'Search...',
  'common.noResults': 'No results found',
  'common.actions': 'Actions',
  'common.versionConflictBanner': 'This record changed elsewhere. Reload the latest version before saving.',
  'common.egp': 'EGP',
  'common.usd': 'USD',

  // Shell & Guard
  'shell.badge': 'Super Admin',
  'shell.verifiedBadge': 'Verified Platform Access',
  'shell.title': 'Rootline Control Plane',
  'shell.subtitle': 'Platform operations & tenant governance',
  'shell.masthead.statusReady': 'System Telemetry: Health Monitor',
  'shell.masthead.statusLinkAria': 'Open system health monitor',
  'shell.masthead.switchToArabic': 'العربية',
  'shell.masthead.switchToEnglish': 'English',
  'shell.masthead.switchingLanguage': 'Updating language...',
  'shell.masthead.languageError': 'Could not update language preference.',
  'shell.masthead.toggleTheme': 'Toggle color mode',
  'shell.masthead.openCrm': 'Open CRM',
  'shell.masthead.signOut': 'Sign out',
  'shell.masthead.signingOut': 'Signing out...',
  'shell.guard.checking': 'Verifying platform administrator access...',
  'shell.guard.redirectingLogin': 'Redirecting to sign in...',
  'shell.guard.forbiddenTitle': 'Platform administrator access required',
  'shell.guard.forbiddenBody': 'Your account does not have active platform administrator privileges for the Super Admin portal.',
  'shell.guard.mfaRequiredTitle': 'Multi-factor authentication required',
  'shell.guard.mfaRequiredBody': 'Platform security policy requires an active authenticator app (TOTP) or passkey before accessing administrative controls.',
  'shell.guard.mfaSetupAction': 'Configure security factors',
  'shell.guard.ipBlockedTitle': 'Access restricted by IP allowlist',
  'shell.guard.ipBlockedBody': 'Your current IP address is not included in the platform administrator allowlist.',
  'shell.guard.backToCrm': 'Return to CRM',
  'shell.guard.errorTitle': 'Unable to verify platform access',

  // Sidebar
  'sidebar.title': 'Platform Portal',
  'sidebar.searchPlaceholder': 'Search admin portal...',
  'sidebar.searchLabel': 'Search platform sections',
  'sidebar.clearSearch': 'Clear search',
  'sidebar.close': 'Close menu',
  'sidebar.open': 'Open platform menu',
  'sidebar.navLabel': 'Platform administration navigation',
  'sidebar.empty': 'No matching sections found.',
  'sidebar.group.management': 'Management',
  'sidebar.group.monitoring': 'Monitoring',
  'sidebar.group.administration': 'Administration',
  'sidebar.tenants': 'Tenants',
  'sidebar.billing': 'Billing & Subscriptions',
  'sidebar.users': 'Users',
  'sidebar.usage': 'Usage & Analytics',
  'sidebar.health': 'System Health',
  'sidebar.security': 'Security',
  'sidebar.support': 'Support',
  'sidebar.settings': 'Settings',

  // Tenants
  'tenants.title': 'Tenants',
  'tenants.subtitle': '{count} tenant organizations',
  'tenants.createAccount': 'Create Tenant',
  'tenants.searchPlaceholder': 'Search by company or admin email...',
  'tenants.allStatuses': 'All statuses',
  'tenants.allPlans': 'All plans',
  'tenants.col.company': 'Company',
  'tenants.col.plan': 'Plan',
  'tenants.col.status': 'Status',
  'tenants.col.users': 'Users',
  'tenants.col.created': 'Created',
  'tenants.col.adminEmail': 'Admin Email',
  'tenants.emptyTitle': 'No tenant organizations yet',
  'tenants.emptyDescription': 'Create the first tenant organization to provision its workspace and subscription.',
  'tenants.emptyCta': 'Create first tenant',
  'tenants.plan.starter': 'Starter',
  'tenants.plan.pro': 'Pro',
  'tenants.plan.enterprise': 'Enterprise',
  'tenants.status.active': 'Active',
  'tenants.status.trial': 'Trial',
  'tenants.status.suspended': 'Suspended',
  'tenants.status.churned': 'Churned',
  'tenants.new.title': 'Create Tenant Account',
  'tenants.new.subtitle': 'Provision a new tenant workspace, subscription plan, and primary owner.',
  'tenants.new.companyInfo': 'Organization & Owner',
  'tenants.new.planLimits': 'Subscription & Limits',
  'tenants.new.accountStatus': 'Initial Status',
  'tenants.new.summary': 'Provisioning Summary',
  'tenants.new.companyName': 'Company name',
  'tenants.new.adminFullName': 'Owner full name',
  'tenants.new.adminEmail': 'Owner email',
  'tenants.new.adminPhone': 'Owner phone',
  'tenants.new.adminPassword': 'Initial password',
  'tenants.new.adminPasswordHintExistingEmail': 'Required for a new account (min 12 characters). Existing accounts are linked automatically without changing their password.',
  'tenants.new.plan': 'Plan',
  'tenants.new.currency': 'Currency',
  'tenants.new.monthlyPrice': 'Monthly price',
  'tenants.new.userLimit': 'Seat limit',
  'tenants.new.userLimitHint': 'Maximum active workspace members allowed on this subscription.',
  'tenants.new.status': 'Status',
  'tenants.new.trialEndDate': 'Trial end date',
  'tenants.new.companyRequired': 'Company name is required.',
  'tenants.new.adminNameRequired': 'Owner full name is required.',
  'tenants.new.adminEmailRequired': 'Owner email is required.',
  'tenants.new.adminEmailInvalid': 'Enter a valid email address.',
  'tenants.new.adminPasswordRequired': 'An initial password is required when creating a new owner account.',
  'tenants.new.adminPasswordMinLength': 'Password must be at least 12 characters.',
  'tenants.new.adminPasswordComplexity': 'Password must be 12–128 characters and include uppercase, lowercase, a number, and a special character (e.g. !@#$).',
  'tenants.new.monthlyPriceMin': 'Monthly price cannot be negative.',
  'tenants.new.generatePassword': 'Generate',
  'tenants.new.copyPassword': 'Copy password',
  'tenants.new.passwordCopied': 'Password copied to clipboard.',
  'tenants.new.passwordGeneratedAndCopied': 'Password generated and copied to clipboard.',
  'tenants.new.showPassword': 'Show password',
  'tenants.new.hidePassword': 'Hide password',
  'billing.validation.tenantRequired': 'Select a tenant.',
  'billing.validation.amountPositive': 'Enter an amount greater than 0.',
  'billing.validation.dueDateBeforeIssued': 'Due date cannot be earlier than the issued date.',
  'billing.validation.paidDateRequired': 'Select a paid date.',
  'settings.validation.platformNameRequired': 'Platform name is required.',
  'settings.validation.supportEmailInvalid': 'Enter a valid support email address.',
  'settings.validation.trialDaysRange': 'Default trial days must be between 1 and 90.',
  'settings.validation.subjectRequired': 'Email subject is required.',
  'settings.validation.bodyRequired': 'Email body is required.',
  'settings.validation.keyNameRequired': 'API key name is required.',
  'settings.validation.webhookUrlHttps': 'Enter a valid HTTPS URL (e.g. https://example.com/hook).',
  'settings.validation.webhookEventsRequired': 'Select at least one event.',
  'support.validation.tenantRequired': 'Select a tenant.',
  'support.validation.subjectRequired': 'Subject is required.',
  'support.validation.descriptionRequired': 'Description is required.',
  'support.validation.broadcastTitleRequired': 'Broadcast title is required.',
  'support.validation.broadcastMessageRequired': 'Broadcast message is required.',
  'security.validation.ipInvalid': 'Enter a valid IPv4/IPv6 address or CIDR (e.g. 203.0.113.10 or 203.0.113.0/24).',
  'security.validation.ipListRequired': 'Add at least one IP/CIDR entry before enabling the IP whitelist.',
  'security.validation.sessionTimeoutRange': 'Session timeout must be between 5 and 480 minutes.',
  'tenants.new.userLimitMin': 'Seat limit must be at least 1.',
  'tenants.new.userLimitMax': 'Seat limit cannot exceed 100,000.',
  'tenants.new.trialEndDateRequired': 'Trial end date is required when status is Trial.',
  'tenants.new.createdToast': 'Tenant organization created.',
  'tenants.new.submitCreate': 'Create tenant',
  'tenants.detail.notFoundTitle': 'Tenant not found',
  'tenants.detail.notFoundBody': 'This tenant organization could not be found.',
  'tenants.detail.tenantIdLabel': 'Tenant ID',
  'tenants.detail.companyAdminInfo': 'Company & Primary Owner',
  'tenants.detail.planSettings': 'Plan & Access Controls',
  'tenants.detail.currentUsersCount': 'Active members',
  'tenants.detail.suspendedReason': 'Suspension / churn reason',
  'tenants.detail.suspendedReasonPlaceholder': 'Document why workspace access is restricted...',
  'tenants.detail.suspensionNotice': 'Suspending or churning a tenant immediately blocks its workspace API and SignalR access.',
  'tenants.detail.userLimitMinCurrent': 'Seat limit cannot be lower than current active members ({count}).',
  'tenants.detail.updatedToast': 'Tenant updated.',

  // Users
  'users.title': 'Platform Users',
  'users.subtitle': '{users} users across {orgs} organizations',
  'users.allCompanies': 'All organizations',
  'users.allStatuses': 'All statuses',
  'users.allRoles': 'All roles',
  'users.mfaFilter': '2FA status',
  'users.status.active': 'Active',
  'users.status.deactivated': 'Deactivated',
  'users.role.owner': 'Owner',
  'users.role.admin': 'Admin',
  'users.role.member': 'Member',
  'users.role.viewer': 'Viewer',
  'users.role.superAdmin': 'Super Admin',
  'users.col.name': 'Name',
  'users.col.email': 'Email',
  'users.col.workspaces': 'Workspaces',
  'users.col.primaryCompany': 'Primary Organization',
  'users.col.role': 'Role',
  'users.col.twoFactor': '2FA',
  'users.col.terms': 'Terms',
  'users.col.status': 'Status',
  'users.col.lastSeen': 'Last Seen',
  'users.col.created': 'Created',
  'users.twoFactorEnabled': 'Enabled',
  'users.twoFactorDisabled': 'Disabled',
  'users.terms.accepted': 'Accepted',
  'users.terms.notRecorded': 'Not recorded',
  'users.emptyTitle': 'No matching users',
  'users.emptyDescription': 'Adjust your search or filters to view platform user accounts.',
  'users.deactivate': 'Deactivate user',
  'users.reactivate': 'Reactivate user',
  'users.confirmDeactivateTitle': 'Deactivate user account?',
  'users.confirmDeactivateBody': 'This immediately revokes all active sessions for {email} and blocks sign-in.',
  'users.confirmReactivateTitle': 'Reactivate user account?',
  'users.confirmReactivateBody': 'Restore sign-in access for {email}.',
  'users.deactivatedToast': 'User deactivated and active sessions revoked.',
  'users.reactivatedToast': 'User reactivated.',
  'users.detail.notFoundTitle': 'User not found',
  'users.detail.notFoundBody': 'This user account does not exist.',
  'users.detail.userIdLabel': 'User ID',
  'users.detail.userInfo': 'Account Profile',
  'users.detail.membershipsTitle': 'Workspace Memberships',
  'users.detail.membershipsEmpty': 'This user does not belong to any tenant workspaces.',
  'users.detail.securitySummary': 'Authentication & Factors',
  'users.detail.platformAdminBadge': 'Platform Super Admin',
  'users.detail.passkeysCount': '{count} passkeys registered',
  'users.detail.termsSection': 'Terms & Conditions Acceptance',
  'users.detail.termsStatus': 'Agreement Status',
  'users.detail.termsAcceptedAt': 'Accepted At',
  'users.detail.termsVersion': 'Terms Version',

  // Billing
  'billing.title': 'Billing & Subscriptions',
  'billing.subtitle': 'Multi-currency recurring revenue and platform invoices',
  'billing.mrr': 'Monthly Recurring Revenue',
  'billing.arr': 'Annual Recurring Revenue',
  'billing.overdueInvoices': 'Overdue Invoices',
  'billing.avgRevPerTenant': 'Avg Revenue / Tenant',
  'billing.projectedAnnual': 'Projected annual run rate',
  'billing.activeTenantsCount': '{count} active paying tenants',
  'billing.noIssues': 'All invoices current',
  'billing.overdueCountPlural': '{count} overdue requiring follow-up',
  'billing.quarterDelta': '{delta} vs prior period',
  'billing.planDistribution': 'Plan Distribution',
  'billing.totalTenants': 'Total tenants',
  'billing.revenueTrend': 'MRR Trend by Currency',
  'billing.revenueTrendDesc': 'Separated totals for EGP and USD subscriptions',
  'billing.invoices': 'Invoices',
  'billing.createInvoice': 'Create Invoice',
  'billing.col.invoiceNumber': 'Invoice #',
  'billing.col.company': 'Tenant',
  'billing.col.amount': 'Amount',
  'billing.col.currency': 'Currency',
  'billing.col.status': 'Status',
  'billing.col.issued': 'Issued',
  'billing.col.due': 'Due',
  'billing.col.paidDate': 'Paid Date',
  'billing.markAsPaid': 'Mark as paid',
  'billing.markedPaidToast': 'Invoice marked as paid.',
  'billing.emptyTitle': 'No invoices found',
  'billing.emptyDescription': 'Create an invoice to track platform billing for a tenant.',
  'billing.status.paid': 'Paid',
  'billing.status.pending': 'Pending',
  'billing.status.overdue': 'Overdue',
  'billing.status.void': 'Void',
  'billing.dialog.tenant': 'Tenant',
  'billing.dialog.selectTenant': 'Select tenant...',
  'billing.dialog.currency': 'Currency',
  'billing.dialog.amount': 'Amount',
  'billing.dialog.issuedDate': 'Issued date',
  'billing.dialog.dueDate': 'Due date',
  'billing.dialog.notes': 'Notes',
  'billing.dialog.markAlreadyPaid': 'Mark as already paid',
  'billing.dialog.paidDate': 'Paid date',
  'billing.dialog.createdToast': 'Invoice created.',

  // Usage
  'usage.title': 'Usage & Analytics',
  'usage.subtitle': 'Cross-tenant adoption, record volume, and document storage',
  'usage.totalTenants': 'Total Tenants',
  'usage.totalActiveUsers': 'Active Users',
  'usage.avgUsersPerTenant': 'Avg Users / Tenant',
  'usage.churnRate': 'Churn Rate',
  'usage.tenantsChurned': '{count} churned',
  'usage.acrossAllTenants': 'Across all active tenants',
  'usage.growthOverTime': 'Tenant & User Growth',
  'usage.growthOverTimeDesc': 'New tenants and cumulative active users over time',
  'usage.newTenants': 'New tenants',
  'usage.activeUsers': 'Active users',
  'usage.topTenantsByRecords': 'Top Tenants by Records & Storage',
  'usage.topTenantsByStorage': 'Top Tenants by Storage',
  'usage.storageBytes': 'Document storage',
  'usage.recordCount': 'CRM records',
  'usage.featureAdoption': 'Module Adoption',
  'usage.featureAdoptionDesc': 'Tenants using each CRM module (non-deleted records)',
  'usage.adoptionCenter': 'Adoption',
  'usage.module.contacts': 'Contacts',
  'usage.module.companies': 'Companies',
  'usage.module.deals': 'Deals',
  'usage.module.tasks': 'Tasks',
  'usage.module.tickets': 'Tickets',
  'usage.module.calls': 'Calls',
  'usage.module.orders': 'Orders',
  'usage.module.products': 'Products',
  'usage.module.documents': 'Documents',
  'usage.apiCalls': 'API Calls',
  'usage.messagesSent': 'Messages Sent',
  'usage.unavailableNotice': 'Not instrumented in this release',

  // Health
  'health.title': 'System Health',
  'health.subtitle': 'Live database, storage, process, and background queue probes',
  'health.dbStatus': 'PostgreSQL Status',
  'health.dbLatencyMs': 'Query Latency',
  'health.dbSize': 'Database Size',
  'health.dbActiveConnections': 'Active Connections',
  'health.storageStatus': 'Document Storage',
  'health.apiUptime': 'API Uptime',
  'health.apiMemoryMb': 'Working Set Memory',
  'health.unhealthyQueues': 'Queue Alerts',
  'health.status.healthy': 'Healthy',
  'health.status.degraded': 'Degraded',
  'health.status.unhealthy': 'Unhealthy',
  'health.status.delayed': 'Delayed',
  'health.status.failing': 'Failing',
  'health.status.unavailable': 'Unavailable',
  'health.queuesTitle': 'Background Queues',
  'health.queuesDesc': 'Live outbox and cleanup queue depth',
  'health.pending': 'Pending',
  'health.failedOrRetried': 'Retrying',
  'health.oldestPendingAge': 'Oldest pending age',
  'health.queueNames.changeNotifications': 'Realtime Change Notifications',
  'health.queueNames.documentStorageCleanups': 'Document Storage Cleanups',
  'health.uptime30d': '30-Day Uptime History',
  'health.responseTime24h': '24-Hour Response Time',
  'health.errorLogs': 'Application Error Logs',
  'health.apmUnavailableReason': 'Requires an external APM or time-series metrics store.',
  'health.errorLogsUnavailableReason': 'Centralized error log aggregation is not enabled.',

  // Security
  'security.title': 'Platform Security',
  'security.subtitle': 'Global admin MFA policy, IP allowlisting, active admin sessions, and audit log',
  'security.settingsTitle': 'Access Policies',
  'security.requireMfaTitle': 'Require MFA for Platform Admins',
  'security.requireMfaDesc': 'Block /api/v1/admin/* requests unless the Super Admin has TOTP or a Passkey enrolled.',
  'security.ipWhitelistTitle': 'Enforce Admin IP Allowlist',
  'security.ipWhitelistDesc': 'Restrict Super Admin portal access to specific IP addresses or CIDR ranges.',
  'security.ipPlaceholder': 'e.g. 197.38.66.0/24 or 203.0.113.10',
  'security.ipDuplicate': 'That IP or CIDR range is already listed.',
  'security.ipInvalid': 'Enter a valid IPv4, IPv6, or CIDR range.',
  'security.sessionTimeoutTitle': 'Admin Session Timeout (minutes)',
  'security.sessionTimeoutDesc': 'Allowed range: 5 to 480 minutes.',
  'security.savedToast': 'Security settings saved.',
  'security.sessionsTitle': 'Active Platform Admin Sessions',
  'security.currentBadge': 'Current session',
  'security.lastSeen': 'Last seen',
  'security.ipAddress': 'IP Address',
  'security.revoke': 'Revoke',
  'security.revokedToast': 'Session revoked.',
  'security.emptySessions': 'No active platform admin sessions.',
  'security.auditLogTitle': 'Platform Audit Log',
  'security.col.timestamp': 'Timestamp',
  'security.col.actor': 'Actor',
  'security.col.action': 'Action',
  'security.col.target': 'Target',
  'security.col.ip': 'IP',
  'security.allActions': 'All actions',
  'security.target.tenant': 'Tenant',
  'security.target.user': 'User',
  'security.target.invoice': 'Invoice',
  'security.target.support_ticket': 'Support Ticket',
  'security.target.broadcast': 'Broadcast',
  'security.target.settings': 'Settings',
  'security.target.email_template': 'Email Template',
  'security.target.api_key': 'API Key',
  'security.target.webhook': 'Webhook',
  'security.target.session': 'Session',
  'security.emptyAuditTitle': 'No audit events recorded',
  'security.emptyAuditDesc': 'Administrative writes will appear here as an append-only ledger.',

  // Support
  'support.title': 'Support & Broadcasts',
  'support.subtitle': 'Platform support tickets and tenant-wide announcements',
  'support.openTickets': 'Open Tickets',
  'support.awaitingResponse': 'Awaiting triage',
  'support.urgentTickets': 'Urgent Tickets',
  'support.needAttention': 'Require immediate review',
  'support.noUrgent': 'No urgent tickets open',
  'support.ticketsTitle': 'Support Tickets',
  'support.createTicket': 'New Ticket',
  'support.col.ticketNumber': 'Ticket #',
  'support.col.tenant': 'Tenant',
  'support.col.subject': 'Subject',
  'support.col.priority': 'Priority',
  'support.col.status': 'Status',
  'support.col.assignedTo': 'Assigned To',
  'support.col.created': 'Created',
  'support.priority.low': 'Low',
  'support.priority.medium': 'Medium',
  'support.priority.high': 'High',
  'support.priority.urgent': 'Urgent',
  'support.status.open': 'Open',
  'support.status.in_progress': 'In Progress',
  'support.status.resolved': 'Resolved',
  'support.status.closed': 'Closed',
  'support.unassigned': 'Unassigned',
  'support.statusUpdatedToast': 'Ticket updated.',
  'support.emptyTicketsTitle': 'No support tickets',
  'support.emptyTicketsDesc': 'Create a ticket to track a tenant support escalation.',
  'support.dialog.tenant': 'Tenant',
  'support.dialog.subject': 'Subject',
  'support.dialog.description': 'Description',
  'support.dialog.priority': 'Priority',
  'support.createdToast': 'Support ticket created.',
  'support.broadcastsTitle': 'Platform Broadcasts',
  'support.newBroadcast': 'New Broadcast',
  'support.recipientsCount': '{count} recipients',
  'support.sentAtBy': 'Sent {date} by {name}',
  'support.audience.all_tenants': 'All Tenants',
  'support.audience.active_only': 'Active Tenants Only',
  'support.audience.trial_only': 'Trial Tenants Only',
  'support.broadcast.dialogTitle': 'Send Platform Broadcast',
  'support.broadcast.titleLabel': 'Title',
  'support.broadcast.titlePlaceholder': 'Scheduled maintenance window...',
  'support.broadcast.messageLabel': 'Message',
  'support.broadcast.messagePlaceholder': 'Write the announcement details...',
  'support.broadcast.audienceLabel': 'Audience',
  'support.broadcast.send': 'Send broadcast',
  'support.broadcast.fillAllFields': 'Please complete title, message, and audience.',
  'support.broadcast.sentToast': 'Broadcast recorded and sent.',

  // Settings
  'settings.title': 'Platform Settings',
  'settings.subtitle': 'Global defaults, email templates, API keys, and webhooks',
  'settings.generalTitle': 'General Configuration',
  'settings.platformName': 'Platform name',
  'settings.supportEmail': 'Support email',
  'settings.defaultTrialDays': 'Default trial days',
  'settings.defaultPlan': 'Default plan',
  'settings.savedToast': 'Platform settings saved.',
  'settings.templatesTitle': 'Email Templates',
  'settings.subjectPrefix': 'Subject:',
  'settings.lastEdited': 'Last updated {date}',
  'settings.editTemplateTitle': 'Edit Email Template',
  'settings.subject': 'Subject',
  'settings.body': 'Body',
  'settings.availableTokens': 'Available placeholders',
  'settings.updatedToast': 'Email template saved.',
  'settings.template.welcome': 'Welcome Email',
  'settings.template.invoice_receipt': 'Invoice Receipt',
  'settings.template.password_reset': 'Password Reset',
  'settings.template.trial_ending': 'Trial Ending Reminder',
  'settings.template.account_suspended': 'Account Suspended',
  'settings.apiKeysTitle': 'Platform API Keys',
  'settings.generateNewKey': 'Generate API Key',
  'settings.keyName': 'Key name',
  'settings.keyNamePlaceholder': 'e.g. Billing Sync Worker',
  'settings.generate': 'Generate key',
  'settings.oneTimeNotice': 'Copy this key now. For security, it will never be shown again.',
  'settings.createdAt': 'Created',
  'settings.lastUsed': 'Last used',
  'settings.keyStatus.active': 'Active',
  'settings.keyStatus.revoked': 'Revoked',
  'settings.revokeConfirmTitle': 'Revoke API key?',
  'settings.revokeConfirmBody': 'Any integration using {name} will immediately lose access.',
  'settings.revokedToast': 'API key revoked.',
  'settings.webhooksTitle': 'Platform Webhooks',
  'settings.addWebhook': 'Add Webhook',
  'settings.endpointUrl': 'Endpoint URL',
  'settings.endpointUrlPlaceholder': 'https://hooks.example.com/platform-events',
  'settings.httpsOnlyHint': 'HTTPS public endpoints only; private/loopback addresses are blocked.',
  'settings.events': 'Subscribed events',
  'settings.lastTriggered': 'Last triggered',
  'settings.webhookCreatedToast': 'Webhook created.',
  'settings.webhookEnabledToast': 'Webhook enabled.',
  'settings.webhookDisabledToast': 'Webhook disabled.',
  'settings.deleteWebhookTitle': 'Delete webhook?',
  'settings.deleteWebhookBody': 'Stop delivering platform events to {url}.',
  'settings.webhookDeletedToast': 'Webhook deleted.',
  'settings.webhookEvent.tenant.created': 'Tenant created',
  'settings.webhookEvent.invoice.paid': 'Invoice paid',
  'settings.webhookEvent.user.deactivated': 'User deactivated',
  'settings.webhookEvent.ticket.created': 'Ticket created',
  'settings.webhookEvent.broadcast.sent': 'Broadcast sent',
} as const

export type SuperAdminKey = keyof typeof en

const ar: Record<SuperAdminKey, string> = {
  // Common
  'common.retry': 'إعادة المحاولة',
  'common.reload': 'إعادة التحميل',
  'common.cancel': 'إلغاء',
  'common.saveChanges': 'حفظ التغييرات',
  'common.saving': 'جارٍ الحفظ...',
  'common.create': 'إنشاء',
  'common.creating': 'جارٍ الإنشاء...',
  'common.edit': 'تعديل',
  'common.view': 'عرض',
  'common.delete': 'حذف',
  'common.add': 'إضافة',
  'common.clear': 'مسح',
  'common.clearFilters': 'مسح الفلاتر',
  'common.all': 'الكل',
  'common.none': 'لا شيء',
  'common.close': 'إغلاق',
  'common.done': 'تم',
  'common.copy': 'نسخ',
  'common.copied': 'تم النسخ',
  'common.loading': 'جارٍ التحميل...',
  'common.loadFailed': 'تعذّر تحميل بيانات المنصة.',
  'common.saveFailed': 'تعذّر حفظ التغييرات.',
  'common.unexpectedError': 'حدث خطأ غير متوقع.',
  'common.unavailable': 'غير متاح',
  'common.notAvailableReason': 'غير مفعّل في البيئة الحالية',
  'common.never': 'أبدًا',
  'common.optional': 'اختياري',
  'common.required': 'مطلوب',
  'common.searchPlaceholder': 'بحث...',
  'common.noResults': 'لا توجد نتائج',
  'common.actions': 'الإجراءات',
  'common.versionConflictBanner': 'تغيّر هذا السجل في جلسة أخرى. أعد تحميل أحدث نسخة قبل الحفظ.',
  'common.egp': 'ج.م',
  'common.usd': 'دولار',

  // Shell & Guard
  'shell.badge': 'مشرف المنصة',
  'shell.verifiedBadge': 'وصول منصة موثّق',
  'shell.title': 'مركز قيادة روتلاين',
  'shell.subtitle': 'تشغيل المنصة وحوكمة العملاء',
  'shell.masthead.statusReady': 'مؤشرات النظام: مراقبة الصحة',
  'shell.masthead.statusLinkAria': 'فتح شاشة صحة النظام',
  'shell.masthead.switchToArabic': 'العربية',
  'shell.masthead.switchToEnglish': 'English',
  'shell.masthead.switchingLanguage': 'جارٍ تحديث اللغة...',
  'shell.masthead.languageError': 'تعذّر تحديث تفضيل اللغة.',
  'shell.masthead.toggleTheme': 'تبديل المظهر الفاتح/الداكن',
  'shell.masthead.openCrm': 'فتح CRM',
  'shell.masthead.signOut': 'تسجيل الخروج',
  'shell.masthead.signingOut': 'جارٍ الخروج...',
  'shell.guard.checking': 'جارٍ التحقق من صلاحية مشرف المنصة...',
  'shell.guard.redirectingLogin': 'جارٍ التحويل إلى تسجيل الدخول...',
  'shell.guard.forbiddenTitle': 'تتطلب هذه البوابة صلاحية مشرف منصة',
  'shell.guard.forbiddenBody': 'لا يملك حسابك صلاحية مشرف منصة نشطة للوصول إلى بوابة المشرف العام.',
  'shell.guard.mfaRequiredTitle': 'مطلوب تفعيل التحقق بخطوتين',
  'shell.guard.mfaRequiredBody': 'تشترط سياسة أمان المنصة تفعيل تطبيق المصادقة (TOTP) أو مفتاح مرور (Passkey) قبل استخدام أدوات الإدارة.',
  'shell.guard.mfaSetupAction': 'إعداد عوامل الأمان',
  'shell.guard.ipBlockedTitle': 'الوصول مقيد بقائمة عناوين IP',
  'shell.guard.ipBlockedBody': 'عنوان IP الحالي غير مدرج ضمن القائمة المسموح بها لمشرفي المنصة.',
  'shell.guard.backToCrm': 'العودة إلى CRM',
  'shell.guard.errorTitle': 'تعذّر التحقق من صلاحية المنصة',

  // Sidebar
  'sidebar.title': 'بوابة المنصة',
  'sidebar.searchPlaceholder': 'ابحث في أقسام البوابة...',
  'sidebar.searchLabel': 'البحث في أقسام المنصة',
  'sidebar.clearSearch': 'مسح البحث',
  'sidebar.close': 'إغلاق القائمة',
  'sidebar.open': 'فتح قائمة المنصة',
  'sidebar.navLabel': 'التنقل في إدارة المنصة',
  'sidebar.empty': 'لا توجد أقسام مطابقة.',
  'sidebar.group.management': 'الإدارة',
  'sidebar.group.monitoring': 'المراقبة',
  'sidebar.group.administration': 'الضبط والدعم',
  'sidebar.tenants': 'العملاء (المساحات)',
  'sidebar.billing': 'الفوترة والاشتراكات',
  'sidebar.users': 'المستخدمون',
  'sidebar.usage': 'الاستخدام والتحليلات',
  'sidebar.health': 'صحة النظام',
  'sidebar.security': 'الأمان والتدقيق',
  'sidebar.support': 'الدعم والتعاميم',
  'sidebar.settings': 'إعدادات المنصة',

  // Tenants
  'tenants.title': 'العملاء',
  'tenants.subtitle': '{count} مساحة عميل',
  'tenants.createAccount': 'إنشاء عميل جديد',
  'tenants.searchPlaceholder': 'ابحث باسم الشركة أو بريد المالك...',
  'tenants.allStatuses': 'كل الحالات',
  'tenants.allPlans': 'كل الخطط',
  'tenants.col.company': 'الشركة',
  'tenants.col.plan': 'الخطة',
  'tenants.col.status': 'الحالة',
  'tenants.col.users': 'المستخدمون',
  'tenants.col.created': 'تاريخ الإنشاء',
  'tenants.col.adminEmail': 'بريد المالك',
  'tenants.emptyTitle': 'لا توجد مساحات عملاء بعد',
  'tenants.emptyDescription': 'أنشئ أول حساب عميل لتهيئة مساحة العمل والاشتراك الخاص به.',
  'tenants.emptyCta': 'إنشاء أول عميل',
  'tenants.plan.starter': 'الأساسية (Starter)',
  'tenants.plan.pro': 'الاحترافية (Pro)',
  'tenants.plan.enterprise': 'المؤسسات (Enterprise)',
  'tenants.status.active': 'نشط',
  'tenants.status.trial': 'تجريبي',
  'tenants.status.suspended': 'معلّق',
  'tenants.status.churned': 'منتهي',
  'tenants.new.title': 'إنشاء حساب عميل جديد',
  'tenants.new.subtitle': 'تهيئة مساحة عمل جديدة وخطة اشتراك وحساب المالك الأساسي.',
  'tenants.new.companyInfo': 'بيانات الشركة والمالك',
  'tenants.new.planLimits': 'الخطة وحدود المقاعد',
  'tenants.new.accountStatus': 'الحالة الأولية',
  'tenants.new.summary': 'ملخص التجهيز',
  'tenants.new.companyName': 'اسم الشركة',
  'tenants.new.adminFullName': 'الاسم الكامل للمالك',
  'tenants.new.adminEmail': 'البريد الإلكتروني للمالك',
  'tenants.new.adminPhone': 'هاتف المالك',
  'tenants.new.adminPassword': 'كلمة المرور الأولية',
  'tenants.new.adminPasswordHintExistingEmail': 'مطلوبة للحساب الجديد (12 حرفًا على الأقل). إذا كان البريد مسجلًا مسبقًا فسيُربط الحساب تلقائيًا دون تغيير كلمة مروره.',
  'tenants.new.plan': 'الخطة',
  'tenants.new.currency': 'العملة',
  'tenants.new.monthlyPrice': 'السعر الشهري',
  'tenants.new.userLimit': 'حد المقاعد',
  'tenants.new.userLimitHint': 'الحد الأقصى لعدد الأعضاء النشطين المسموح بهم في هذا الاشتراك.',
  'tenants.new.status': 'الحالة',
  'tenants.new.trialEndDate': 'تاريخ انتهاء الفترة التجريبية',
  'tenants.new.companyRequired': 'اسم الشركة مطلوب.',
  'tenants.new.adminNameRequired': 'الاسم الكامل للمالك مطلوب.',
  'tenants.new.adminEmailRequired': 'البريد الإلكتروني للمالك مطلوب.',
  'tenants.new.adminEmailInvalid': 'أدخل بريدًا إلكترونيًا صالحًا.',
  'tenants.new.adminPasswordRequired': 'كلمة المرور الأولية مطلوبة عند إنشاء حساب مالك جديد.',
  'tenants.new.adminPasswordMinLength': 'يجب ألا تقل كلمة المرور عن 12 حرفًا.',
  'tenants.new.adminPasswordComplexity': 'كلمة المرور يجب أن تكون 12–128 حرفًا وتحتوي على حرف كبير وحرف صغير ورقم ورمز خاص (مثل !@#$).',
  'tenants.new.monthlyPriceMin': 'السعر الشهري لا يمكن أن يكون قيمة سالبة.',
  'tenants.new.generatePassword': 'توليد',
  'tenants.new.copyPassword': 'نسخ كلمة المرور',
  'tenants.new.passwordCopied': 'تم نسخ كلمة المرور إلى الحافظة.',
  'tenants.new.passwordGeneratedAndCopied': 'تم توليد كلمة المرور ونسخها إلى الحافظة.',
  'tenants.new.showPassword': 'إظهار كلمة المرور',
  'tenants.new.hidePassword': 'إخفاء كلمة المرور',
  'billing.validation.tenantRequired': 'اختر عميلًا أولًا.',
  'billing.validation.amountPositive': 'أدخل مبلغًا أكبر من 0.',
  'billing.validation.dueDateBeforeIssued': 'تاريخ الاستحقاق لا يمكن أن يكون قبل تاريخ الإصدار.',
  'billing.validation.paidDateRequired': 'اختر تاريخ الدفع.',
  'settings.validation.platformNameRequired': 'اسم المنصة مطلوب.',
  'settings.validation.supportEmailInvalid': 'أدخل بريد دعم إلكتروني صالحًا.',
  'settings.validation.trialDaysRange': 'أيام التجربة الافتراضية يجب أن تكون بين 1 و90 يومًا.',
  'settings.validation.subjectRequired': 'عنوان الرسالة مطلوب.',
  'settings.validation.bodyRequired': 'محتوى الرسالة مطلوب.',
  'settings.validation.keyNameRequired': 'اسم مفتاح API مطلوب.',
  'settings.validation.webhookUrlHttps': 'أدخل رابط HTTPS صالحًا (مثل https://example.com/hook).',
  'settings.validation.webhookEventsRequired': 'اختر حدثًا واحدًا على الأقل.',
  'support.validation.tenantRequired': 'اختر عميلًا أولًا.',
  'support.validation.subjectRequired': 'الموضوع مطلوب.',
  'support.validation.descriptionRequired': 'الوصف مطلوب.',
  'support.validation.broadcastTitleRequired': 'عنوان التعميم مطلوب.',
  'support.validation.broadcastMessageRequired': 'نص التعميم مطلوب.',
  'security.validation.ipInvalid': 'أدخل عنوان IP أو CIDR صالحًا (مثل 203.0.113.10 أو 203.0.113.0/24).',
  'security.validation.ipListRequired': 'أضف عنوان IP/CIDR واحدًا على الأقل قبل تفعيل القائمة المسموح بها.',
  'security.validation.sessionTimeoutRange': 'مدة انتهاء الجلسة يجب أن تكون بين 5 و480 دقيقة.',
  'tenants.new.userLimitMin': 'يجب أن يكون حد المقاعد 1 على الأقل.',
  'tenants.new.userLimitMax': 'لا يمكن أن يتجاوز حد المقاعد 100,000.',
  'tenants.new.trialEndDateRequired': 'تاريخ انتهاء الفترة التجريبية مطلوب عند اختيار الحالة التجريبية.',
  'tenants.new.createdToast': 'تم إنشاء حساب العميل.',
  'tenants.new.submitCreate': 'إنشاء العميل',
  'tenants.detail.notFoundTitle': 'العميل غير موجود',
  'tenants.detail.notFoundBody': 'تعذّر العثور على مساحة العميل المطلوبة.',
  'tenants.detail.tenantIdLabel': 'معرّف العميل',
  'tenants.detail.companyAdminInfo': 'بيانات الشركة والمالك الأساسي',
  'tenants.detail.planSettings': 'إعدادات الخطة والوصول',
  'tenants.detail.currentUsersCount': 'الأعضاء النشطون',
  'tenants.detail.suspendedReason': 'سبب التعليق أو الإنهاء',
  'tenants.detail.suspendedReasonPlaceholder': 'وثّق سبب تقييد الوصول إلى مساحة العمل...',
  'tenants.detail.suspensionNotice': 'تعليق العميل أو إنهاؤه يوقف فورًا وصوله إلى واجهات CRM وSignalR.',
  'tenants.detail.userLimitMinCurrent': 'لا يمكن خفض حد المقاعد عن عدد الأعضاء النشطين الحاليين ({count}).',
  'tenants.detail.updatedToast': 'تم تحديث بيانات العميل.',

  // Users
  'users.title': 'مستخدمو المنصة',
  'users.subtitle': '{users} مستخدم عبر {orgs} مساحة',
  'users.allCompanies': 'كل الشركات',
  'users.allStatuses': 'كل الحالات',
  'users.allRoles': 'كل الأدوار',
  'users.mfaFilter': 'حالة التحقق بخطوتين',
  'users.status.active': 'نشط',
  'users.status.deactivated': 'معطّل',
  'users.role.owner': 'مالك',
  'users.role.admin': 'مدير',
  'users.role.member': 'عضو',
  'users.role.viewer': 'مشاهد',
  'users.role.superAdmin': 'مشرف منصة',
  'users.col.name': 'الاسم',
  'users.col.email': 'البريد الإلكتروني',
  'users.col.workspaces': 'المساحات',
  'users.col.primaryCompany': 'الشركة الأساسية',
  'users.col.role': 'الدور',
  'users.col.twoFactor': 'التحقق بخطوتين',
  'users.col.status': 'الحالة',
  'users.col.lastSeen': 'آخر ظهور',
  'users.col.created': 'تاريخ الإنشاء',
  'users.twoFactorEnabled': 'مفعّل',
  'users.twoFactorDisabled': 'غير مفعّل',
  'users.emptyTitle': 'لا يوجد مستخدمون مطابقون',
  'users.emptyDescription': 'عدّل البحث أو الفلاتر لعرض حسابات مستخدمي المنصة.',
  'users.deactivate': 'تعطيل المستخدم',
  'users.reactivate': 'إعادة تفعيل المستخدم',
  'users.confirmDeactivateTitle': 'تعطيل حساب المستخدم؟',
  'users.confirmDeactivateBody': 'سيتم إبطال جميع جلسات {email} النشطة فورًا ومنعه من تسجيل الدخول.',
  'users.confirmReactivateTitle': 'إعادة تفعيل حساب المستخدم؟',
  'users.confirmReactivateBody': 'استعادة صلاحية تسجيل الدخول للحساب {email}.',
  'users.deactivatedToast': 'تم تعطيل المستخدم وإبطال جلساته النشطة.',
  'users.reactivatedToast': 'تمت إعادة تفعيل المستخدم.',
  'users.detail.notFoundTitle': 'المستخدم غير موجود',
  'users.detail.notFoundBody': 'حساب المستخدم المطلوب غير موجود.',
  'users.detail.userIdLabel': 'معرّف المستخدم',
  'users.detail.userInfo': 'ملف الحساب',
  'users.detail.membershipsTitle': 'عضويات مساحات العمل',
  'users.detail.membershipsEmpty': 'هذا المستخدم غير منضم إلى أي مساحة عمل.',
  'users.detail.securitySummary': 'المصادقة وعوامل الأمان',
  'users.detail.platformAdminBadge': 'مشرف منصة عام',
  'users.detail.passkeysCount': '{count} مفاتيح مرور مسجلة',
  'users.col.terms': 'الشروط والأحكام',
  'users.terms.accepted': 'تمت الموافقة',
  'users.terms.notRecorded': 'غير مسجّلة',
  'users.detail.termsSection': 'الموافقة على الشروط والأحكام',
  'users.detail.termsStatus': 'حالة الموافقة',
  'users.detail.termsAcceptedAt': 'تاريخ الموافقة',
  'users.detail.termsVersion': 'إصدار الشروط',

  // Billing
  'billing.title': 'الفوترة والاشتراكات',
  'billing.subtitle': 'الإيرادات الدورية متعددة العملات وفواتير المنصة',
  'billing.mrr': 'الإيراد الشهري المتكرر (MRR)',
  'billing.arr': 'الإيراد السنوي المتكرر (ARR)',
  'billing.overdueInvoices': 'الفواتير المتأخرة',
  'billing.avgRevPerTenant': 'متوسط الإيراد لكل عميل',
  'billing.projectedAnnual': 'المعدل السنوي المتوقع',
  'billing.activeTenantsCount': '{count} عملاء نشطين',
  'billing.noIssues': 'جميع الفواتير منتظمة',
  'billing.overdueCountPlural': '{count} فاتورة متأخرة تحتاج متابعة',
  'billing.quarterDelta': '{delta} مقارنة بالفترة السابقة',
  'billing.planDistribution': 'توزيع الخطط',
  'billing.totalTenants': 'إجمالي العملاء',
  'billing.revenueTrend': 'اتجاه MRR حسب العملة',
  'billing.revenueTrendDesc': 'مجاميع منفصلة لاشتراكات الجنيه المصري والدولار',
  'billing.invoices': 'الفواتير',
  'billing.createInvoice': 'إنشاء فاتورة',
  'billing.col.invoiceNumber': 'رقم الفاتورة',
  'billing.col.company': 'العميل',
  'billing.col.amount': 'المبلغ',
  'billing.col.currency': 'العملة',
  'billing.col.status': 'الحالة',
  'billing.col.issued': 'تاريخ الإصدار',
  'billing.col.due': 'تاريخ الاستحقاق',
  'billing.col.paidDate': 'تاريخ السداد',
  'billing.markAsPaid': 'وسم كمدفوعة',
  'billing.markedPaidToast': 'تم توثيق سداد الفاتورة.',
  'billing.emptyTitle': 'لا توجد فواتير',
  'billing.emptyDescription': 'أنشئ فاتورة لمتابعة مستحقات المنصة لأحد العملاء.',
  'billing.status.paid': 'مدفوعة',
  'billing.status.pending': 'قيد الانتظار',
  'billing.status.overdue': 'متأخرة',
  'billing.status.void': 'ملغاة',
  'billing.dialog.tenant': 'العميل',
  'billing.dialog.selectTenant': 'اختر العميل...',
  'billing.dialog.currency': 'العملة',
  'billing.dialog.amount': 'المبلغ',
  'billing.dialog.issuedDate': 'تاريخ الإصدار',
  'billing.dialog.dueDate': 'تاريخ الاستحقاق',
  'billing.dialog.notes': 'ملاحظات',
  'billing.dialog.markAlreadyPaid': 'مسدّدة بالفعل',
  'billing.dialog.paidDate': 'تاريخ السداد',
  'billing.dialog.createdToast': 'تم إنشاء الفاتورة.',

  // Usage
  'usage.title': 'الاستخدام والتحليلات',
  'usage.subtitle': 'تبنّي الوحدات عبر العملاء وحجم السجلات ومساحة التخزين الفعلية',
  'usage.totalTenants': 'إجمالي العملاء',
  'usage.totalActiveUsers': 'المستخدمون النشطون',
  'usage.avgUsersPerTenant': 'متوسط المستخدمين لكل عميل',
  'usage.churnRate': 'معدل الانسحاب',
  'usage.tenantsChurned': '{count} منتهي',
  'usage.acrossAllTenants': 'عبر جميع العملاء النشطين',
  'usage.growthOverTime': 'نمو العملاء والمستخدمين',
  'usage.growthOverTimeDesc': 'العملاء الجدد وإجمالي المستخدمين النشطين بمرور الوقت',
  'usage.newTenants': 'عملاء جدد',
  'usage.activeUsers': 'مستخدمون نشطون',
  'usage.topTenantsByRecords': 'أعلى العملاء حسب السجلات والتخزين',
  'usage.topTenantsByStorage': 'أعلى العملاء حسب التخزين',
  'usage.storageBytes': 'مساحة المستندات',
  'usage.recordCount': 'سجلات CRM',
  'usage.featureAdoption': 'تبنّي الوحدات',
  'usage.featureAdoptionDesc': 'العملاء المستخدمون لكل وحدة CRM (السجلات غير المحذوفة)',
  'usage.adoptionCenter': 'التبنّي',
  'usage.module.contacts': 'جهات الاتصال',
  'usage.module.companies': 'الشركات',
  'usage.module.deals': 'الصفقات',
  'usage.module.tasks': 'المهام',
  'usage.module.tickets': 'التذاكر',
  'usage.module.calls': 'المكالمات',
  'usage.module.orders': 'الطلبات',
  'usage.module.products': 'المنتجات',
  'usage.module.documents': 'المستندات',
  'usage.apiCalls': 'طلبات API',
  'usage.messagesSent': 'الرسائل المرسلة',
  'usage.unavailableNotice': 'غير مفعّل في هذا الإصدار',

  // Health
  'health.title': 'صحة النظام',
  'health.subtitle': 'فحص حي لقاعدة البيانات وتخزين المستندات والعملية والطوابير',
  'health.dbStatus': 'حالة PostgreSQL',
  'health.dbLatencyMs': 'زمن استجابة الاستعلام',
  'health.dbSize': 'حجم قاعدة البيانات',
  'health.dbActiveConnections': 'الاتصالات النشطة',
  'health.storageStatus': 'تخزين المستندات',
  'health.apiUptime': 'مدة تشغيل API',
  'health.apiMemoryMb': 'استهلاك الذاكرة',
  'health.unhealthyQueues': 'تنبيهات الطوابير',
  'health.status.healthy': 'سليم',
  'health.status.degraded': 'متدهور',
  'health.status.unhealthy': 'غير سليم',
  'health.status.delayed': 'متأخر',
  'health.status.failing': 'متعثر',
  'health.status.unavailable': 'غير متاح',
  'health.queuesTitle': 'طوابير الخلفية',
  'health.queuesDesc': 'الحالة الفعلية لطوابير الإشعارات وتنظيف الملفات',
  'health.pending': 'معلّق',
  'health.failedOrRetried': 'إعادة محاولة',
  'health.oldestPendingAge': 'عمر أقدم عنصر معلّق',
  'health.queueNames.changeNotifications': 'إشعارات التغيير اللحظية',
  'health.queueNames.documentStorageCleanups': 'تنظيف ملفات التخزين',
  'health.uptime30d': 'سجل التوافر (30 يومًا)',
  'health.responseTime24h': 'زمن الاستجابة (24 ساعة)',
  'health.errorLogs': 'سجل أخطاء التطبيق',
  'health.apmUnavailableReason': 'يتطلب نظام APM أو قاعدة مقاييس زمنية خارجية.',
  'health.errorLogsUnavailableReason': 'تجميع سجلات الأخطاء المركزي غير مفعّل.',

  // Security
  'security.title': 'أمان المنصة',
  'security.subtitle': 'سياسة التحقق بخطوتين للمشرفين، قائمة IP المسموح بها، الجلسات النشطة، وسجل التدقيق',
  'security.settingsTitle': 'سياسات الوصول',
  'security.requireMfaTitle': 'فرض التحقق بخطوتين لمشرفي المنصة',
  'security.requireMfaDesc': 'منع طلبات /api/v1/admin/* ما لم يكن لدى المشرف TOTP أو Passkey مفعّل.',
  'security.ipWhitelistTitle': 'تفعيل قائمة IP المسموح بها',
  'security.ipWhitelistDesc': 'حصر الوصول لبوابة المشرف العام على عناوين IP أو نطاقات CIDR محددة.',
  'security.ipPlaceholder': 'مثال: 197.38.66.0/24 أو 203.0.113.10',
  'security.ipDuplicate': 'عنوان IP أو النطاق مدرج بالفعل.',
  'security.ipInvalid': 'أدخل عنوان IPv4 أو IPv6 أو نطاق CIDR صالحًا.',
  'security.sessionTimeoutTitle': 'مهلة جلسة المشرف (بالدقائق)',
  'security.sessionTimeoutDesc': 'النطاق المسموح: من 5 إلى 480 دقيقة.',
  'security.savedToast': 'تم حفظ إعدادات الأمان.',
  'security.sessionsTitle': 'جلسات مشرفي المنصة النشطة',
  'security.currentBadge': 'الجلسة الحالية',
  'security.lastSeen': 'آخر نشاط',
  'security.ipAddress': 'عنوان IP',
  'security.revoke': 'إبطال',
  'security.revokedToast': 'تم إبطال الجلسة.',
  'security.emptySessions': 'لا توجد جلسات مشرف منصة نشطة.',
  'security.auditLogTitle': 'سجل تدقيق المنصة',
  'security.col.timestamp': 'الوقت',
  'security.col.actor': 'المنفّذ',
  'security.col.action': 'الإجراء',
  'security.col.target': 'الهدف',
  'security.col.ip': 'IP',
  'security.allActions': 'كل الإجراءات',
  'security.target.tenant': 'عميل',
  'security.target.user': 'مستخدم',
  'security.target.invoice': 'فاتورة',
  'security.target.support_ticket': 'تذكرة دعم',
  'security.target.broadcast': 'تعميم',
  'security.target.settings': 'إعدادات',
  'security.target.email_template': 'قالب بريد',
  'security.target.api_key': 'مفتاح API',
  'security.target.webhook': 'Webhook',
  'security.target.session': 'جلسة',
  'security.emptyAuditTitle': 'لا توجد أحداث تدقيق مسجلة',
  'security.emptyAuditDesc': 'ستظهر كل عمليات الكتابة الإدارية هنا في سجل غير قابل للتعديل.',

  // Support
  'support.title': 'الدعم والتعاميم',
  'support.subtitle': 'تذاكر دعم المنصة والتعاميم الموجهة للعملاء',
  'support.openTickets': 'التذاكر المفتوحة',
  'support.awaitingResponse': 'بانتظار المعالجة',
  'support.urgentTickets': 'التذاكر العاجلة',
  'support.needAttention': 'تتطلب مراجعة فورية',
  'support.noUrgent': 'لا توجد تذاكر عاجلة مفتوحة',
  'support.ticketsTitle': 'تذاكر الدعم',
  'support.createTicket': 'تذكرة جديدة',
  'support.col.ticketNumber': 'رقم التذكرة',
  'support.col.tenant': 'العميل',
  'support.col.subject': 'الموضوع',
  'support.col.priority': 'الأولوية',
  'support.col.status': 'الحالة',
  'support.col.assignedTo': 'المسؤول',
  'support.col.created': 'تاريخ الإنشاء',
  'support.priority.low': 'منخفضة',
  'support.priority.medium': 'متوسطة',
  'support.priority.high': 'عالية',
  'support.priority.urgent': 'عاجلة',
  'support.status.open': 'مفتوحة',
  'support.status.in_progress': 'قيد المعالجة',
  'support.status.resolved': 'تم الحل',
  'support.status.closed': 'مغلقة',
  'support.unassigned': 'غير مسندة',
  'support.statusUpdatedToast': 'تم تحديث التذكرة.',
  'support.emptyTicketsTitle': 'لا توجد تذاكر دعم',
  'support.emptyTicketsDesc': 'أنشئ تذكرة لمتابعة طلب دعم لأحد العملاء.',
  'support.dialog.tenant': 'العميل',
  'support.dialog.subject': 'الموضوع',
  'support.dialog.description': 'الوصف',
  'support.dialog.priority': 'الأولوية',
  'support.createdToast': 'تم إنشاء تذكرة الدعم.',
  'support.broadcastsTitle': 'التعاميم',
  'support.newBroadcast': 'تعميم جديد',
  'support.recipientsCount': '{count} مستلم',
  'support.sentAtBy': 'أُرسل في {date} بواسطة {name}',
  'support.audience.all_tenants': 'جميع العملاء',
  'support.audience.active_only': 'العملاء النشطون فقط',
  'support.audience.trial_only': 'العملاء التجريبيون فقط',
  'support.broadcast.dialogTitle': 'إرسال تعميم للمنصة',
  'support.broadcast.titleLabel': 'العنوان',
  'support.broadcast.titlePlaceholder': 'موعد صيانة مجدولة...',
  'support.broadcast.messageLabel': 'نص التعميم',
  'support.broadcast.messagePlaceholder': 'اكتب تفاصيل الإعلان...',
  'support.broadcast.audienceLabel': 'الفئة المستهدفة',
  'support.broadcast.send': 'إرسال التعميم',
  'support.broadcast.fillAllFields': 'يرجى تعبئة العنوان والرسالة والفئة المستهدفة.',
  'support.broadcast.sentToast': 'تم حفظ وإرسال التعميم.',

  // Settings
  'settings.title': 'إعدادات المنصة',
  'settings.subtitle': 'الإعدادات العامة وقوالب البريد ومفاتيح API والـWebhooks',
  'settings.generalTitle': 'الإعدادات العامة',
  'settings.platformName': 'اسم المنصة',
  'settings.supportEmail': 'بريد الدعم',
  'settings.defaultTrialDays': 'أيام الفترة التجريبية الافتراضية',
  'settings.defaultPlan': 'الخطة الافتراضية',
  'settings.savedToast': 'تم حفظ إعدادات المنصة.',
  'settings.templatesTitle': 'قوالب البريد الإلكتروني',
  'settings.subjectPrefix': 'العنوان:',
  'settings.lastEdited': 'آخر تحديث {date}',
  'settings.editTemplateTitle': 'تعديل قالب البريد',
  'settings.subject': 'العنوان',
  'settings.body': 'المحتوى',
  'settings.availableTokens': 'المتغيرات المتاحة',
  'settings.updatedToast': 'تم حفظ قالب البريد.',
  'settings.template.welcome': 'رسالة الترحيب',
  'settings.template.invoice_receipt': 'إيصال الفاتورة',
  'settings.template.password_reset': 'إعادة تعيين كلمة المرور',
  'settings.template.trial_ending': 'تنبيه انتهاء الفترة التجريبية',
  'settings.template.account_suspended': 'إشعار تعليق الحساب',
  'settings.apiKeysTitle': 'مفاتيح API للمنصة',
  'settings.generateNewKey': 'إنشاء مفتاح API',
  'settings.keyName': 'اسم المفتاح',
  'settings.keyNamePlaceholder': 'مثال: مزامنة الفوترة',
  'settings.generate': 'توليد المفتاح',
  'settings.oneTimeNotice': 'انسخ هذا المفتاح الآن. لأسباب أمنية لن يظهر مرة أخرى.',
  'settings.createdAt': 'تاريخ الإنشاء',
  'settings.lastUsed': 'آخر استخدام',
  'settings.keyStatus.active': 'نشط',
  'settings.keyStatus.revoked': 'ملغى',
  'settings.revokeConfirmTitle': 'إلغاء مفتاح API؟',
  'settings.revokeConfirmBody': 'أي تكامل يستخدم {name} سيفقد الصلاحية فورًا.',
  'settings.revokedToast': 'تم إلغاء مفتاح API.',
  'settings.webhooksTitle': 'روابط Webhooks للمنصة',
  'settings.addWebhook': 'إضافة Webhook',
  'settings.endpointUrl': 'عنوان الاستقبال (URL)',
  'settings.endpointUrlPlaceholder': 'https://hooks.example.com/platform-events',
  'settings.httpsOnlyHint': 'روابط HTTPS العامة فقط؛ العناوين الداخلية والمحلية محجوبة.',
  'settings.events': 'الأحداث المشترك بها',
  'settings.lastTriggered': 'آخر تشغيل',
  'settings.webhookCreatedToast': 'تم إنشاء الـWebhook.',
  'settings.webhookEnabledToast': 'تم تفعيل الـWebhook.',
  'settings.webhookDisabledToast': 'تم تعطيل الـWebhook.',
  'settings.deleteWebhookTitle': 'حذف الـWebhook؟',
  'settings.deleteWebhookBody': 'إيقاف إرسال أحداث المنصة إلى {url}.',
  'settings.webhookDeletedToast': 'تم حذف الـWebhook.',
  'settings.webhookEvent.tenant.created': 'إنشاء عميل',
  'settings.webhookEvent.invoice.paid': 'سداد فاتورة',
  'settings.webhookEvent.user.deactivated': 'تعطيل مستخدم',
  'settings.webhookEvent.ticket.created': 'إنشاء تذكرة',
  'settings.webhookEvent.broadcast.sent': 'إرسال تعميم',
}

export function superAdminDirection(language: string): SuperAdminDir {
  return language === 'ar' ? 'rtl' : 'ltr'
}

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  )
}

export function superAdminText(
  language: string,
  key: SuperAdminKey,
  params?: Record<string, string | number>
): string {
  const dict = language === 'ar' ? ar : en
  return interpolate(dict[key] ?? en[key], params)
}

export function superAdminErrorText(
  language: string,
  error: ServiceError | null | undefined,
  fallback?: string
): string | null {
  return serviceErrorText(language, error, fallback)
}

export function normalizeSuperAdminSearch(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim()
}

export type SuperAdminRouteKey =
  | 'sidebar.tenants'
  | 'sidebar.billing'
  | 'sidebar.users'
  | 'sidebar.usage'
  | 'sidebar.health'
  | 'sidebar.security'
  | 'sidebar.support'
  | 'sidebar.settings'

const routeTopics: Record<SuperAdminRouteKey, string> = {
  'sidebar.tenants': 'tenants workspaces companies organizations organizations plans subscriptions العميل العملاء الشركات المساحات خطط اشتراك',
  'sidebar.billing': 'billing subscriptions invoices mrr arr currency egp usd الفوترة الاشتراكات الفواتير الايرادات العملة جنيه دولار',
  'sidebar.users': 'users members accounts roles mfa 2fa المستخدمون الاعضاء الحسابات الادوار التحقق',
  'sidebar.usage': 'usage analytics adoption storage documents records الاستخدام التحليلات التخزين المستندات السجلات',
  'sidebar.health': 'health database postgres queues latency memory uptime الصحة قاعدة البيانات الطوابير الذاكرة التوافر',
  'sidebar.security': 'security mfa ip whitelist cidr sessions audit log الامان الجلسات التدقيق سجل الحظر',
  'sidebar.support': 'support tickets broadcasts announcements الدعم التذاكر التعاميم البلاغات',
  'sidebar.settings': 'settings email templates api keys webhooks general trial الاعدادات القوالب مفاتيح البريد',
}

export function superAdminSearchTerms(key: SuperAdminRouteKey): string {
  return `${en[key]} ${ar[key]} ${routeTopics[key]}`
}

function saLocale(language: string): string {
  return language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
}

export function formatSaCurrency(
  language: string,
  amount: number,
  currency: 'EGP' | 'USD' | string
): string {
  const code = currency.toUpperCase() === 'EGP' ? 'EGP' : 'USD'
  return new Intl.NumberFormat(saLocale(language), {
    style: 'currency',
    currency: code,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function formatSaNumber(
  language: string,
  value: number,
  maxFractionDigits = 2
): string {
  return new Intl.NumberFormat(saLocale(language), {
    maximumFractionDigits: maxFractionDigits,
  }).format(value)
}

export function formatSaDate(language: string, value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return typeof value === 'string' ? value : ''
  return new Intl.DateTimeFormat(saLocale(language), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatSaDateTime(language: string, value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return typeof value === 'string' ? value : ''
  return new Intl.DateTimeFormat(saLocale(language), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatSaBytes(language: string, bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return `${formatSaNumber(language, 0)} B`
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const val = bytes / Math.pow(1024, exp)
  return `${formatSaNumber(language, val, exp === 0 ? 0 : 1)} ${units[exp]}`
}

export function saTenantStatusLabel(language: string, status: string): string {
  switch (status.toLowerCase()) {
    case 'active': return superAdminText(language, 'tenants.status.active')
    case 'trial': return superAdminText(language, 'tenants.status.trial')
    case 'suspended': return superAdminText(language, 'tenants.status.suspended')
    case 'churned': return superAdminText(language, 'tenants.status.churned')
    default: return status
  }
}

export function saPlanLabel(language: string, plan: string): string {
  switch (plan.toLowerCase()) {
    case 'starter': return superAdminText(language, 'tenants.plan.starter')
    case 'pro': return superAdminText(language, 'tenants.plan.pro')
    case 'enterprise': return superAdminText(language, 'tenants.plan.enterprise')
    default: return plan
  }
}

export function saInvoiceStatusLabel(language: string, status: string): string {
  switch (status.toLowerCase()) {
    case 'paid': return superAdminText(language, 'billing.status.paid')
    case 'pending': return superAdminText(language, 'billing.status.pending')
    case 'overdue': return superAdminText(language, 'billing.status.overdue')
    case 'void': return superAdminText(language, 'billing.status.void')
    default: return status
  }
}

export function saTicketStatusLabel(language: string, status: string): string {
  switch (status.toLowerCase().replace(/\s+/g, '_')) {
    case 'open': return superAdminText(language, 'support.status.open')
    case 'in_progress': return superAdminText(language, 'support.status.in_progress')
    case 'resolved': return superAdminText(language, 'support.status.resolved')
    case 'closed': return superAdminText(language, 'support.status.closed')
    default: return status
  }
}

export function saTicketPriorityLabel(language: string, priority: string): string {
  switch (priority.toLowerCase()) {
    case 'low': return superAdminText(language, 'support.priority.low')
    case 'medium': return superAdminText(language, 'support.priority.medium')
    case 'high': return superAdminText(language, 'support.priority.high')
    case 'urgent': return superAdminText(language, 'support.priority.urgent')
    default: return priority
  }
}

export function saBroadcastAudienceLabel(language: string, audience: string): string {
  switch (audience.toLowerCase().replace(/\s+/g, '_')) {
    case 'all_tenants': return superAdminText(language, 'support.audience.all_tenants')
    case 'active_only': return superAdminText(language, 'support.audience.active_only')
    case 'trial_only': return superAdminText(language, 'support.audience.trial_only')
    default: return audience
  }
}

export function saEmailTemplateLabel(language: string, code: string): string {
  switch (code.toLowerCase()) {
    case 'welcome': return superAdminText(language, 'settings.template.welcome')
    case 'invoice_receipt': return superAdminText(language, 'settings.template.invoice_receipt')
    case 'password_reset': return superAdminText(language, 'settings.template.password_reset')
    case 'trial_ending': return superAdminText(language, 'settings.template.trial_ending')
    case 'account_suspended': return superAdminText(language, 'settings.template.account_suspended')
    default: return code
  }
}

export function saAuditTargetLabel(language: string, targetType: string): string {
  switch (targetType.toLowerCase()) {
    case 'tenant': return superAdminText(language, 'security.target.tenant')
    case 'user': return superAdminText(language, 'security.target.user')
    case 'invoice': return superAdminText(language, 'security.target.invoice')
    case 'support_ticket': return superAdminText(language, 'security.target.support_ticket')
    case 'broadcast': return superAdminText(language, 'security.target.broadcast')
    case 'settings': return superAdminText(language, 'security.target.settings')
    case 'email_template': return superAdminText(language, 'security.target.email_template')
    case 'api_key': return superAdminText(language, 'security.target.api_key')
    case 'webhook': return superAdminText(language, 'security.target.webhook')
    case 'session': return superAdminText(language, 'security.target.session')
    default: return targetType
  }
}

export function saHealthStatusLabel(language: string, status: string): string {
  switch (status.toLowerCase()) {
    case 'healthy': return superAdminText(language, 'health.status.healthy')
    case 'degraded': return superAdminText(language, 'health.status.degraded')
    case 'unhealthy': return superAdminText(language, 'health.status.unhealthy')
    case 'delayed': return superAdminText(language, 'health.status.delayed')
    case 'failing': return superAdminText(language, 'health.status.failing')
    case 'unavailable': return superAdminText(language, 'health.status.unavailable')
    default: return status
  }
}

export function saModuleLabel(language: string, moduleName: string): string {
  switch (moduleName.toLowerCase()) {
    case 'contacts': return superAdminText(language, 'usage.module.contacts')
    case 'companies': return superAdminText(language, 'usage.module.companies')
    case 'deals': return superAdminText(language, 'usage.module.deals')
    case 'tasks': return superAdminText(language, 'usage.module.tasks')
    case 'tickets': return superAdminText(language, 'usage.module.tickets')
    case 'calls': return superAdminText(language, 'usage.module.calls')
    case 'orders': return superAdminText(language, 'usage.module.orders')
    case 'products': return superAdminText(language, 'usage.module.products')
    case 'documents': return superAdminText(language, 'usage.module.documents')
    default: return moduleName
  }
}

export function saWebhookEventLabel(language: string, eventName: string): string {
  switch (eventName) {
    case 'tenant.created': return superAdminText(language, 'settings.webhookEvent.tenant.created')
    case 'invoice.paid': return superAdminText(language, 'settings.webhookEvent.invoice.paid')
    case 'user.deactivated': return superAdminText(language, 'settings.webhookEvent.user.deactivated')
    case 'ticket.created': return superAdminText(language, 'settings.webhookEvent.ticket.created')
    case 'broadcast.sent': return superAdminText(language, 'settings.webhookEvent.broadcast.sent')
    default: return eventName
  }
}
