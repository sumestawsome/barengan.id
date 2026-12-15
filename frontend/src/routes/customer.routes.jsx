import ProtectedRoute from '@/components/common/ProtectedRoute';
import { AuthLayout, CustomerLayout } from '@/components/layout';
import HomePage from '@/pages/public/HomePage';
import CatalogPage from '@/pages/public/CatalogPage';
import ProductDetailPage from '@/pages/public/ProductDetailPage';
import CheckoutPage from '@/pages/customer/CheckoutPage';
import PaymentPage from '@/pages/customer/PaymentPage';
import OrdersPage from '@/pages/customer/OrdersPage';
import OrderDetailPage from '@/pages/customer/OrderDetailPage';
import WalletPage from '@/pages/customer/WalletPage';
import VaultPage from '@/pages/customer/VaultPage';
import ComplaintsPage from '@/pages/customer/ComplaintsPage';
import LoginPage from '@/pages/public/LoginPage';
import RegisterPage from '@/pages/public/RegisterPage';

export const customerRoutes = [
  {
    path: '/',
    element: <CustomerLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'catalog', element: <CatalogPage /> },
      { path: 'faq', element: <HomePage /> },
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
            <PaymentPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders',
        element: (
          <ProtectedRoute>
            <OrdersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'wallet',
        element: (
          <ProtectedRoute>
            <WalletPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/orders',
        element: (
          <ProtectedRoute>
            <OrdersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/orders/:id',
        element: (
          <ProtectedRoute>
            <OrderDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/wallet',
        element: (
          <ProtectedRoute>
            <WalletPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/vault',
        element: (
          <ProtectedRoute>
            <VaultPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/vault/:orderId',
        element: (
          <ProtectedRoute>
            <VaultPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard/complaints',
        element: (
          <ProtectedRoute>
            <ComplaintsPage />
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