/** A member's role in a studio. */
export type StudioRole = 'Owner' | 'Manager' | 'Employee';

const EMPLOYEE_ALIASES = new Set(['3', 'pracownik', 'employee']);
const OWNER_ALIASES = new Set(['1', 'właściciel', 'wlasciciel', 'owner']);
const MANAGER_ALIASES = new Set(['2', 'manager']);

export function normalizeStudioRole(role?: string | null): StudioRole | null {
  if (!role) return null;

  const normalized = role.trim().toLowerCase();
  if (OWNER_ALIASES.has(normalized)) return 'Owner';
  if (MANAGER_ALIASES.has(normalized)) return 'Manager';
  if (EMPLOYEE_ALIASES.has(normalized)) return 'Employee';

  return null;
}

export function isEmployeeRole(role?: string | null): boolean {
  return normalizeStudioRole(role) === 'Employee';
}

export function isOwnerRole(role?: string | null): boolean {
  return normalizeStudioRole(role) === 'Owner';
}

/**
 * Owners and managers set the studio up (services, prices, bays, opening hours, the product catalogue), delete
 * records, generate reports and invite employees. The API enforces the same split (policy `OwnerOrManager`).
 */
export function canManageStudio(role?: string | null): boolean {
  const normalized = normalizeStudioRole(role);
  return normalized === 'Owner' || normalized === 'Manager';
}
