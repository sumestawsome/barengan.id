import ProtectedRoute from '@/components/common/ProtectedRoute';
import { AuthLayout, CustomerLayout } from '@/components/layout';
import {
  AuthPlaceholderPage,
  LandingPlaceholderPage,
  ProtectedPlaceholderPage,
} from '@/pages/placeholders/BasePlaceholders';

export const customerRoutes = [
  {
    path: '/',
    element: <CustomerLayout />,
    children: [
      { index: true, element: <LandingPlaceholderPage /> },
      {
        path: 'orders',
        element: (
          <ProtectedRoute>
            <ProtectedPlaceholderPage title="Pesanan & Grup Saya" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'wallet',
        element: (
          <ProtectedRoute>
            <ProtectedPlaceholderPage title="Dompet & Mutasi Saldo" />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: '/login',
    element: (
      <AuthLayout>
        <AuthPlaceholderPage mode="login" />
      </AuthLayout>
    ),
  },
  {
    path: '/register',
    element: (
      <AuthLayout>
        <AuthPlaceholderPage mode="register" />
      </AuthLayout>
    ),
  },
];
