import ProtectedRoute from '@/components/common/ProtectedRoute';
import { AuthLayout, CustomerLayout } from '@/components/layout';
import { ProtectedPlaceholderPage } from '@/pages/placeholders/BasePlaceholders';
import HomePage from '@/pages/public/HomePage';
import CatalogPage from '@/pages/public/CatalogPage';
import ProductDetailPage from '@/pages/public/ProductDetailPage';
import CheckoutPage from '@/pages/customer/CheckoutPage';
import LoginPage from '@/pages/public/LoginPage';
import RegisterPage from '@/pages/public/RegisterPage';

export const customerRoutes = [
  {
    path: '/',
    element: <CustomerLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'catalog', element: <CatalogPage /> },
      { path: 'products/:slug', element: <ProductDetailPage /> },
      {
        path: 'checkout',
        element: (
          <ProtectedRoute>
            <CheckoutPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'payment/:orderId',
        element: (
          <ProtectedRoute>
            <ProtectedPlaceholderPage title="Pembayaran Pesanan" />
          </ProtectedRoute>
        ),
      },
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
      {
        path: 'dashboard/orders',
        element: (
          <ProtectedRoute>
            <ProtectedPlaceholderPage title="Pesanan & Grup Saya" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/orders/:id',
        element: (
          <ProtectedRoute>
            <ProtectedPlaceholderPage title="Detail Pesanan" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/wallet',
        element: (
          <ProtectedRoute>
            <ProtectedPlaceholderPage title="Dompet & Mutasi Saldo" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/vault',
        element: (
          <ProtectedRoute>
            <ProtectedPlaceholderPage title="Credential Vault" />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/complaints',
        element: (
          <ProtectedRoute>
            <ProtectedPlaceholderPage title="Tiket Komplain" />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: '/login',
    element: (
      <AuthLayout>
        <LoginPage />
      </AuthLayout>
    ),
  },
  {
    path: '/register',
    element: (
      <AuthLayout>
        <RegisterPage />
      </AuthLayout>
    ),
  },
];