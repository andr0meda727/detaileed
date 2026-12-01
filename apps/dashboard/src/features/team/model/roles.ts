import type { BadgeTone } from '@detaileed/ui';

/** Studio roles as the API numbers them, with their Polish labels and badge tones. */
export const ROLES = [
  {
    id: 1,
    name: 'Właściciel',
    description: 'Pełen dostęp: dane studia, profil w katalogu i cały zespół',
    tone: 'info',
  },
  {
    id: 2,
    name: 'Manager',
    description: 'Konfiguruje studio (usługi, ceny, stanowiska, godziny, magazyn), raporty i zaprasza pracowników',
    tone: 'neutral',
  },
  {
    id: 3,
    name: 'Pracownik',
    description: 'Codzienna praca: rezerwacje, klienci i ruchy w magazynie',
    tone: 'neutral',
  },
] as const satisfies readonly { id: number; name: string; description: string; tone: BadgeTone }[];

export type Role = (typeof ROLES)[number];

export const OWNER_ROLE_ID = 1;
export const EMPLOYEE_ROLE_ID = 3;

/** Roles that can be invited or assigned: the API refuses to make anyone an owner. */
export const ASSIGNABLE_ROLES = ROLES.filter((r) => r.id !== OWNER_ROLE_ID);

/** Roles the caller may invite to: the owner any assignable role, a manager only employees. */
export function invitableRoles(isOwner: boolean): Role[] {
  return isOwner ? ASSIGNABLE_ROLES : ROLES.filter((r) => r.id === EMPLOYEE_ROLE_ID);
}

/** The role for an id, falling back to "Pracownik" for unknown ids. */
export function roleById(id: number): Role {
  return ROLES.find((r) => r.id === id) ?? ROLES[2];
}
