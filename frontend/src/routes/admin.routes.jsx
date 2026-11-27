import AdminRoute from '@/components/common/AdminRoute';
import { AdminLayout } from '@/components/layout';
import { AdminDashboardPlaceholderPage } from '@/pages/placeholders/BasePlaceholders';

export const adminRoutes = [
  {
    path: '/admin',
    element: (
      <AdminRoute>
        <AdminLayout />
      </AdminRoute>
    ),
    children: [{ index: true, element: <AdminDashboardPlaceholderPage /> }],
  },
];
