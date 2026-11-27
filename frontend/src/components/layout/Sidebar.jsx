import {
  CheckCircle2,
  ClipboardList,
  KeyRound,
  Layers,
  LayoutDashboard,
  MessageSquareWarning,
  Package,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';

const ADMIN_MENUS = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Produk & Paket', to: '/admin/products', icon: Package },
  { label: 'Kategori & FAQ', to: '/admin/categories', icon: Layers },
  { label: 'Moderasi Grup', to: '/admin/groups', icon: Users },
  { label: 'Verifikasi Pembayaran', to: '/admin/verifications', icon: CheckCircle2 },
  { label: 'Vault Kredensial', to: '/admin/provisioning', icon: KeyRound },
  { label: 'Komplain', to: '/admin/complaints', icon: MessageSquareWarning },
  { label: 'Audit Log', to: '/admin/audit-logs', icon: ClipboardList },
];

/**
 * Navigasi vertikal Backpage Admin yang responsif (drawer mobile + fixed desktop).
 */
export default function Sidebar({ isOpen = false, onClose }) {
  const navContent = (
    <div className="h-full flex flex-col bg-white border-r border-slate-200 w-64">
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
        <Link to="/admin" className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#023E8A] text-white font-extrabold text-sm">
            B
          </span>
          <div>
            <span className="text-sm font-extrabold text-slate-900 block leading-tight">
              Barengan.id
            </span>
            <span className="text-[11px] font-semibold text-slate-400">Backpage Admin</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup menu admin"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {ADMIN_MENUS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors duration-150',
                  isActive
                    ? 'bg-[#EBF3FE] text-[#023E8A] font-semibold'
                    : 'text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900'
                )
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 text-xs text-slate-400">
        Sumestawsome • UAS MVP v0.1
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose?.();
          }}
        >
          <aside className="h-full">{navContent}</aside>
        </div>
      ) : null}
    </>
  );
}
