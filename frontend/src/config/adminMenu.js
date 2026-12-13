const adminMenu = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/admin',
    end: true,
    enabled: true,
  },
  {
    id: 'products',
    label: 'Produk & Paket',
    path: '/admin/products',
    enabled: true,
  },
  {
    id: 'categories',
    label: 'Kategori & FAQ',
    path: '/admin/categories',
    enabled: true,
  },
  {
    id: 'verifications',
    label: 'Verifikasi Pembayaran',
    path: '/admin/verifications',
    enabled: true,
  },
  {
    id: 'topup-verifications',
    label: 'Verifikasi Top-Up',
    path: '/admin/topup-verifications',
    enabled: true,
  },
  {
    id: 'groups',
    label: 'Grup & Provisioning',
    path: '/admin/groups',
    enabled: true,
  },
  {
    id: 'complaints',
    label: 'Komplain',
    path: '/admin/complaints',
    enabled: true,
  },
  {
    id: 'audit-logs',
    label: 'Audit Log',
    path: '/admin/audit-logs',
    enabled: true,
  },
];

export { adminMenu };
export default adminMenu;
