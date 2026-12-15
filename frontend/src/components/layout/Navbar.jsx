import { useState } from 'react';
import { LogOut, Menu, Shield, User, Wallet, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';

const NAV_ITEMS = [
  { key: 'home', label: 'Beranda', to: '/' },
  { key: 'catalog', label: 'Katalog', to: '/catalog' },
  { key: 'how-it-works', label: 'Cara Kerja', to: '/#cara-kerja' },
  { key: 'orders', label: 'Grup Saya', to: '/orders' },
  { key: 'wallet', label: 'Dompet', to: '/wallet' },
];

function isNavItemActive(itemKey, location) {
  const { pathname, hash } = location;

  if (itemKey === 'home') {
    return pathname === '/' && hash !== '#cara-kerja';
  }
  if (itemKey === 'how-it-works') {
    return pathname === '/' && hash === '#cara-kerja';
  }
  if (itemKey === 'catalog') {
    return pathname === '/catalog' || pathname.startsWith('/products/');
  }
  if (itemKey === 'orders') {
    return pathname === '/orders' || pathname.startsWith('/dashboard/orders');
  }
  if (itemKey === 'wallet') {
    return pathname === '/wallet' || pathname.startsWith('/dashboard/wallet');
  }
  return false;
}

/**
 * Header navigasi publik dan customer bergaya Clean Flat & Trust-Blue (#023E8A).
 */
export default function Navbar() {
  const { isAuthenticated, isLoading, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const showDevUiLink = import.meta.env.DEV;

  const handleNavClick = (event, item) => {
    setMobileOpen(false);
    if (item.key === 'how-it-works' && location.pathname === '/') {
      event.preventDefault();
      const targetEl = document.getElementById('cara-kerja');
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      navigate('/#cara-kerja', { replace: true });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo -> Landing Page */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#023E8A] text-white font-extrabold text-base">
            B
          </span>
          <span className="text-lg font-extrabold tracking-tight text-slate-900">
            Barengan<span className="text-[#023E8A]">.id</span>
          </span>
        </Link>

        {/* Desktop Nav (mulai lg:1024px agar 768px tablet bebas horizontal overflow) */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Navigasi Utama">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item.key, location);
            return (
              <Link
                key={item.key}
                to={item.to}
                onClick={(event) => handleNavClick(event, item)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#023E8A]/30',
                  active
                    ? 'bg-[#EBF3FE] text-[#023E8A] font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {showDevUiLink ? (
            <Link
              to="/dev/ui"
              aria-current={location.pathname === '/dev/ui' ? 'page' : undefined}
              className={cn(
                'px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors duration-150',
                location.pathname === '/dev/ui'
                  ? 'bg-[#EBF3FE] text-[#023E8A]'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
              )}
            >
              UI Kit
            </Link>
          ) : null}
        </nav>

        {/* Auth Actions */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          {isLoading ? (
            <div
              className="h-9 w-40 rounded-lg bg-slate-100 animate-pulse"
              aria-hidden="true"
            />
          ) : isAuthenticated ? (
            <>
              <Link
                to="/wallet"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBF3FE] text-[#023E8A] text-xs font-semibold tabular-nums whitespace-nowrap hover:bg-[#DCEAFE] transition-colors duration-150"
              >
                <Wallet className="w-3.5 h-3.5 shrink-0" />
                <span>Rp {Number(user?.balance || 0).toLocaleString('id-ID')}</span>
              </Link>
              {user?.role === 'admin' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/admin')}
                  leftIcon={<Shield className="w-3.5 h-3.5" />}
                >
                  Panel Admin
                </Button>
              ) : null}
              <div className="inline-flex items-center gap-2 pl-2 border-l border-slate-200">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-slate-700 shrink-0">
                  <User className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold text-slate-800 max-w-[130px] truncate">
                  {user?.name || 'Pengguna'}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Keluar"
                  title="Keluar"
                  className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors duration-150 cursor-pointer shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <Button type="button" variant="ghost" size="sm" onClick={() => navigate('/login')}>
                Masuk
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={() => navigate('/register')}>
                Daftar Gratis
              </Button>
            </>
          )}
        </div>

        {/* Mobile & Tablet Toggle (< 1024px) */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigasi"
          aria-expanded={mobileOpen}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors duration-150 cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen ? (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item.key, location);
            return (
              <Link
                key={item.key}
                to={item.to}
                onClick={(event) => handleNavClick(event, item)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150',
                  active
                    ? 'bg-[#EBF3FE] text-[#023E8A] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {showDevUiLink ? (
            <Link
              to="/dev/ui"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-50"
            >
              UI Kit (Dev)
            </Link>
          ) : null}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
            {isLoading ? (
              <div
                className="h-9 w-full rounded-lg bg-slate-100 animate-pulse"
                aria-hidden="true"
              />
            ) : isAuthenticated ? (
              <>
                <Badge variant="primary" className="tabular-nums">
                  Saldo: Rp {Number(user?.balance || 0).toLocaleString('id-ID')}
                </Badge>
                {user?.role === 'admin' ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate('/admin');
                    }}
                    leftIcon={<Shield className="w-3.5 h-3.5" />}
                  >
                    Panel Admin
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={logout}
                  leftIcon={<LogOut className="w-3.5 h-3.5" />}
                >
                  Keluar
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/login');
                  }}
                >
                  Masuk
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/register');
                  }}
                >
                  Daftar
                </Button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
