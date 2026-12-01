import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { isEmployeeRole } from '@/shared/lib/studioRole';
import { ReportsView } from '@/features/reports';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const Route = createFileRoute('/_signed-in/s/$studioId/reports')({
  // The report range lives in the URL (?from=2026-01-01&to=2026-01-31), so it can be shared or bookmarked.
  validateSearch: z.object({ from: isoDate.optional().catch(undefined), to: isoDate.optional().catch(undefined) }),
  // Reports show revenue, so they are for owners and managers; the sidebar hides the link and this guards a typed URL.
  beforeLoad: ({ context, params }) => {
    if (isEmployeeRole(context.studio.role)) {
      throw redirect({ to: '/s/$studioId', params: { studioId: params.studioId } });
    }
  },
  component: ReportsView,
});
