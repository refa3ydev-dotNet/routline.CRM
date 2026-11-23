type ScopeOf = (resource: string, action: string) => string;

// Both the menu and direct routes follow the server's effective matrix. These checks are
// presentation only: each implemented API independently enforces its BLL permission gate.
const rules: { path: string; permissions: [string, string][] }[] = [
  { path: '/settings/workspace', permissions: [['settings.workspace', 'view']] },
  { path: '/settings/account-defaults', permissions: [['settings.account-defaults', 'manage']] },
  { path: '/settings/audit-log', permissions: [['settings.audit', 'view']] },
  { path: '/settings/users-teams/permission-sets', permissions: [['settings.permission-sets', 'view']] },
  { path: '/settings/users-teams', permissions: [
    ['settings.members', 'view'], ['settings.teams', 'view'], ['settings.permission-sets', 'view'],
  ] },
  { path: '/settings/properties', permissions: [['settings.properties', 'view']] },
  { path: '/settings/objects', permissions: [['settings.objects', 'view']] },
  // Backup is currently a UI only. Keep it in the company administration scope; no
  // backup API or permission grant is implied by access to this page.
  { path: '/settings/backup-restore', permissions: [['settings.workspace', 'manage']] },
];

/** null identifies personal settings, which do not need a company administration grant. */
export function settingsPageAccess(pathname: string, scopeOf: ScopeOf): boolean | null {
  const rule = rules.find(({ path }) => pathname === path || pathname.startsWith(path + '/'));
  return rule ? rule.permissions.some(([resource, action]) => scopeOf(resource, action) !== 'none') : null;
}
