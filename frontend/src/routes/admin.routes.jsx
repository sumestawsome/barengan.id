import React from 'react';
import { Navigate, Route } from 'react-router-dom';
import AdminRoute from '../components/common/AdminRoute';
import AdminLayout from '../components/layout/AdminLayout';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminCategoriesPage from '../pages/admin/AdminCategoriesPage';
import AdminProductsPage from '../pages/admin/AdminProductsPage';
import AdminProductFormPage from '../pages/admin/AdminProductFormPage';

function AdminModulePlaceholder({ pageTitle }) {
  return (
    <section className="space-y-2">
      <h1 className="text-xl font-semibold text-slate-900">{pageTitle}</h1>
      <p className="text-sm text-slate-500">
        Modul {pageTitle} akan dihubungkan pada tahap pengembangan berikutnya.
      </p>
    </section>
  );
}

function wrapAdminPage(component) {
  return (
    <AdminRoute>
      <AdminLayout>{component}</AdminLayout>
    </AdminRoute>
  );
}

export const adminRoutes = [
  <Route
    key="route-admin-root"
    path="/admin"
    element={<Navigate to="/admin/dashboard" replace />}
  />,
  <Route
    key="route-admin-dashboard"
    path="/admin/dashboard"
    element={wrapAdminPage(<AdminDashboardPage />)}
  />,
  <Route
    key="route-admin-categories"
    path="/admin/categories"
    element={wrapAdminPage(<AdminCategoriesPage />)}
  />,
  <Route
    key="route-admin-products"
    path="/admin/products"
    element={wrapAdminPage(<AdminProductsPage />)}
  />,
  <Route
    key="route-admin-products-new"
    path="/admin/products/new"
    element={wrapAdminPage(<AdminProductFormPage />)}
  />,
  <Route
    key="route-admin-products-edit"
    path="/admin/products/:id/edit"
    element={wrapAdminPage(<AdminProductFormPage />)}
  />,
  <Route
    key="route-admin-verifikasi-bayar"
    path="/admin/verifikasi-bayar"
    element={wrapAdminPage(<AdminModulePlaceholder pageTitle="Verifikasi Bayar" />)}
  />,
  <Route
    key="route-admin-verifikasi-topup"
    path="/admin/verifikasi-topup"
    element={wrapAdminPage(<AdminModulePlaceholder pageTitle="Verifikasi Top-Up" />)}
  />,
  <Route
    key="route-admin-grup-provisioning"
    path="/admin/grup-provisioning"
    element={wrapAdminPage(<AdminModulePlaceholder pageTitle="Grup & Provisioning" />)}
  />,
  <Route
    key="route-admin-paket"
    path="/admin/paket"
    element={wrapAdminPage(<AdminModulePlaceholder pageTitle="Paket" />)}
  />,
  <Route
    key="route-admin-faq"
    path="/admin/faq"
    element={wrapAdminPage(<AdminModulePlaceholder pageTitle="FAQ" />)}
  />,
  <Route
    key="route-admin-komplain"
    path="/admin/komplain"
    element={wrapAdminPage(<AdminModulePlaceholder pageTitle="Komplain" />)}
  />,
  <Route
    key="route-admin-audit-log"
    path="/admin/audit-log"
    element={wrapAdminPage(<AdminModulePlaceholder pageTitle="Audit Log" />)}
  />,
];

export default adminRoutes;