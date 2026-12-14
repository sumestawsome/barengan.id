import { useState } from 'react';
import { LogOut, Menu, Shield, User, Wallet, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';

const NAV_ITEMS = [
  { label: 'Katalog', to: '/' },
  { label: 'Cara Kerja', to: '/#cara-kerja' },
  { label: 'Grup Saya', to: '/orders' },
  { label: 'Dompet', to: '/wallet' },
];

/**
 * Header navigasi publik dan customer bergaya Clean Flat & Trust-Blue (#023E8A).
 */
export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#023E8A] text-white font-extrabold text-base">
            B
          </span>
          <span className="text-lg font-extrabold tracking-tight text-slate-900">
            Barengan<span className="text-[#023E8A]">.id</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'px-3.5 py-2 rounded-lg text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-[#EBF3FE] text-[#023E8A] font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          <NavLink
            to="/dev/ui"
            className={({ isActive }) =>
              cn(
                'px-3 py-2 rounded-lg text-xs font-semibold transition-colors duration-150',
                isActive
                  ? 'bg-[#EBF3FE] text-[#023E8A]'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
              )
            }
          >
            UI Kit
          </NavLink>
        </nav>

        {/* Auth Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          {isAuthenticated ? (
            <>
              <Link
                to="/wallet"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBF3FE] text-[#023E8A] text-xs font-semibold tabular-nums"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Rp {Number(user?.balance || 0).toLocaleString('id-ID')}</span>
              </Link>
              {user?.role === 'admin' ? (
                <Link to="/admin">
                  <Button variant="outline" size="sm" leftIcon={<Shield className="w-3.5 h-3.5" />}>
                    Panel Admin
                  </Button>
                </Link>
              ) : null}
              <div className="inline-flex items-center gap-2 pl-2 border-l border-slate-200">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-slate-700">
                  <User className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold text-slate-800 max-w-[120px] truncate">
                  {user?.name || 'Pengguna'}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Keluar"
                  className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors duration-150 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Masuk
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Daftar Gratis
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigasi"
          className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors duration-150 cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen ? (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'block px-3 py-2.5 rounded-lg text-sm font-medium',
                  isActive ? 'bg-[#EBF3FE] text-[#023E8A] font-semibold' : 'text-slate-700 hover:bg-slate-50'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <Badge variant="primary" className="tabular-nums">
                  Saldo: Rp {Number(user?.balance || 0).toLocaleString('id-ID')}
                </Badge>
                <Button variant="outline" size="sm" onClick={logout} leftIcon={<LogOut className="w-3.5 h-3.5" />}>
                  Keluar
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" size="sm" fullWidth>
                    Masuk
                  </Button>
                </Link>
                <Link to="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" size="sm" fullWidth>
                    Daftar
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
