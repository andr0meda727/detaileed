import type { Metadata } from 'next';
import { VisitDetails } from '@/features/account';

export const metadata: Metadata = { title: 'Wizyta' };

type Props = { params: Promise<{ id: string }> };

export default async function VisitPage({ params }: Props) {
  const { id } = await params;
  return <VisitDetails id={id} />;
}
