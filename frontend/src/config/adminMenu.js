export const ADMIN_MENU_ITEMS = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    path: '/admin/dashboard',
    icon: 'LayoutDashboard',
  },
  {
    key: 'payment-verifications',
    label: 'Verifikasi Bayar',
    path: '/admin/verifikasi-bayar',
    icon: 'CreditCard',
    verificationTab: 'payments',
  },
  {
    key: 'topup-verifications',
    label: 'Verifikasi Top-Up',
    path: '/admin/verifikasi-topup',
    icon: 'Wallet',
    verificationTab: 'topups',
  },
  {
    key: 'groups-provisioning',
    label: 'Grup & Provisioning',
    path: '/admin/grup-provisioning',
    icon: 'Users',
  },
  {
    key: 'products',
    label: 'Produk',
    path: '/admin/produk',
    icon: 'Package',
  },
  {
    key: 'plans',
    label: 'Paket',
    path: '/admin/paket',
    icon: 'Layers',
  },
  {
    key: 'categories',
    label: 'Kategori',
    path: '/admin/kategori',
    icon: 'FolderTree',
  },
  {
    key: 'faq',
    label: 'FAQ',
    path: '/admin/faq',
    icon: 'HelpCircle',
  },
  {
    key: 'complaints',
    label: 'Komplain',
    path: '/admin/komplain',
    icon: 'MessageSquareWarning',
  },
  {
    key: 'audit-log',
    label: 'Audit Log',
    path: '/admin/audit-log',
    icon: 'FileText',
  },
];

export default ADMIN_MENU_ITEMS;