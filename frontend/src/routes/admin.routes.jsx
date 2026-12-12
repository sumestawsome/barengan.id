import { Navigate } from 'react-router-dom';
import AdminRoute from '@/components/common/AdminRoute';
import AdminLayout from '@/components/layout/AdminLayout';
import AdminDashboardPage from '@/pages/admin/AdminDashboardPage';
import AdminCategoriesPage from '@/pages/admin/AdminCategoriesPage';
import AdminProductsPage from '@/pages/admin/AdminProductsPage';
import AdminProductFormPage from '@/pages/admin/AdminProductFormPage';
import AdminPlansPage from '@/pages/admin/AdminPlansPage';
import AdminFaqsPage from '@/pages/admin/AdminFaqsPage';
import AdminVerificationPage from '@/pages/admin/AdminVerificationPage';
import AdminTopupVerificationPage from '@/pages/admin/AdminTopupVerificationPage';
import AdminGroupsPage from '@/pages/admin/AdminGroupsPage';
import AdminGroupDetailPage from '@/pages/admin/AdminGroupDetailPage';
import AdminComplaintsPage from '@/pages/admin/AdminComplaintsPage';
import AdminAuditLogsPage from '@/pages/admin/AdminAuditLogsPage';

export const adminRoutes = [
  {
    path: '/admin',
    element: (
      <AdminRoute>
        <AdminLayout />
      </AdminRoute>
    ),
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'dashboard', element: <Navigate to="/admin" replace /> },
      { path: 'categories', element: <AdminCategoriesPage /> },
      { path: 'products', element: <AdminProductsPage /> },
      { path: 'products/new', element: <AdminProductFormPage /> },
      { path: 'products/:id/edit', element: <AdminProductFormPage /> },
      { path: 'plans', element: <AdminPlansPage /> },
      { path: 'faqs', element: <AdminFaqsPage /> },
      { path: 'verifications', element: <AdminVerificationPage /> },
      { path: 'topup-verifications', element: <AdminTopupVerificationPage /> },
      { path: 'groups', element: <AdminGroupsPage /> },
      { path: 'groups/:id', element: <AdminGroupDetailPage /> },
      { path: 'complaints', element: <AdminComplaintsPage /> },
      { path: 'audit-logs', element: <AdminAuditLogsPage /> },
    ],
  },
];

export default adminRoutes;
