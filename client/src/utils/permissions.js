/**
 * Client-side permissions evaluator
 */
export function hasPermission(adminUser, permission) {
  if (!adminUser) return false;
  const role = String(adminUser.role || '').toLowerCase().replace(/\s+/g, '');
  if (role === 'superadmin' || adminUser.isOwner) return true;

  const permissions = Array.isArray(adminUser.permissions) ? adminUser.permissions : [];
  if (permissions.includes('*') || permissions.includes('all')) return true;

  if (permissions.includes(permission)) return true;

  // Wildcard match, e.g. 'bookings.*'
  const [scope] = permission.split('.');
  if (scope && permissions.includes(`${scope}.*`)) return true;

  // Hotel admin default fallback when no custom permissions array assigned
  if (role === 'admin' && (!adminUser.permissions || adminUser.permissions.length === 0)) return true;

  return false;
}
