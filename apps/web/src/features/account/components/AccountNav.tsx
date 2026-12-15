'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Tabs, TabsList, TabsTrigger } from '@detaileed/ui';

const TABS = [
  { href: '/account', label: 'Dane kontaktowe' },
  { href: '/account/cars', label: 'Moje auta' },
  { href: '/account/bookings', label: 'Moje rezerwacje' },
  { href: '/account/visits', label: 'Wizyty' },
  { href: '/account/messages', label: 'Wiadomości' },
  { href: '/account/reviews', label: 'Opinie' },
  { href: '/account/security', label: 'Hasło' },
];

/** A tab owns its page and the pages below it (`/account/visits/{id}`); "Dane kontaktowe" only `/account` itself. */
const owns = (href: string, pathname: string) =>
  pathname === href || (href !== '/account' && pathname.startsWith(`${href}/`));

/** Tabs of the customer account: one page per tab, so the tab follows the URL and the page renders the content. */
export function AccountNav() {
  const pathname = usePathname();
  const current = TABS.find((tab) => owns(tab.href, pathname))?.href ?? pathname;
  return (
    <Tabs value={current}>
      <TabsList aria-label="Konto">
        {TABS.map((tab) => (
          <TabsTrigger key={tab.href} value={tab.href} asChild>
            <Link
              href={tab.href}
              // A page below the tab (a visit's details) marks it as the current section, not the current page.
              aria-current={pathname === tab.href ? 'page' : current === tab.href ? 'true' : undefined}
            >
              {tab.label}
            </Link>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
