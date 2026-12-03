import type { Metadata } from 'next';
import { MyVisitsView } from '@/features/account';

export const metadata: Metadata = { title: 'Wizyty' };

export default function MyVisitsPage() {
  return <MyVisitsView />;
}
