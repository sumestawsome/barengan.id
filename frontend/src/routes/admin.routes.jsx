import React from 'react';
import { Navigate, Route } from 'react-router-dom';
import AdminRoute from '../components/auth/AdminRoute';
import AdminLayout from '../layouts/AdminLayout';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminCategoriesPage from '../pages/admin/AdminCategoriesPage';
import AdminProductsPage from '../pages/admin/AdminProductsPage';
import AdminProductFormPage from '../pages/admin/AdminProductFormPage';

const PlaceholderAdminPage = ({ title }) => (
  <div className="p-6">
    <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
    <p className="mt-1 text-sm text-slate-500">
      Halaman {title} siap dikembangkan pada modul terkait.
    </p>
  </div>
);

const withAdminShell = (element) => (
  <AdminRoute>
    <AdminLayout>{element}</AdminLayout>
  </AdminRoute>
);

export const adminRoutes = [
  <Route
    key="admin-index"
    path="/admin"
    element={<Navigate to="/admin/dashboard" replace />}
  />,
  <Route
    key="admin-dashboard"
    path="/admin/dashboard"
    element={withAdminShell(<AdminDashboardPage />)}
  />,
  <Route
    key="admin-verifikasi-bayar"
    path="/admin/verifikasi-bayar"
    element={withAdminShell(<PlaceholderAdminPage title="Verifikasi Bayar" />)}
  />,
  <Route
    key="admin-verifikasi-topup"
    path="/admin/verifikasi-topup"
    element={withAdminShell(<PlaceholderAdminPage title="Verifikasi Top-Up" />)}
  />,
  <Route
    key="admin-grup-provisioning"
    path="/admin/grup-provisioning"
    element={withAdminShell(<PlaceholderAdminPage title="Grup & Provisioning" />)}
  />,
  <Route
    key="admin-produk"
    path="/admin/produk"
    element={withAdminShell(<AdminProductsPage />)}
  />,
  <Route
    key="admin-produk-baru"
    path="/admin/produk/baru"
    element={withAdminShell(<AdminProductFormPage />)}
  />,
  <Route
    key="admin-produk-edit"
    path="/admin/produk/:id/edit"
    element={withAdminShell(<AdminProductFormPage />)}
  />,
  <Route
    key="admin-paket"
    path="/admin/paket"
    element={withAdminShell(<PlaceholderAdminPage title="Paket" />)}
  />,
  <Route
    key="admin-kategori"
    path="/admin/kategori"
    element={withAdminShell(<AdminCategoriesPage />)}
  />,
  <Route
    key="admin-faq"
    path="/admin/faq"
    element={withAdminShell(<PlaceholderAdminPage title="FAQ" />)}
  />,
  <Route
    key="admin-komplain"
    path="/admin/komplain"
    element={withAdminShell(<PlaceholderAdminPage title="Komplain" />)}
  />,
  <Route
    key="admin-audit-log"
    path="/admin/audit-log"
    element={withAdminShell(<PlaceholderAdminPage title="Audit Log" />)}
  />,
];

export default adminRoutes;