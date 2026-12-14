import { useState } from 'react';
import { ArrowLeft, LogOut, Menu } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import DynamicSeo from '@/components/common/DynamicSeo';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import Sidebar from './Sidebar';

/**
 * Layout Backpage Admin dengan Sidebar responsif dan AdminHeader bersih.
 */
export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      <DynamicSeo title="Panel Admin" noindex />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* AdminHeader */}
        <header className="h-16 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              Panel Operasional Admin
            </h1>
            <Badge variant="primary" className="hidden sm:inline-flex shrink-0">Admin</Badge>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <span className="hidden md:inline text-xs font-medium text-slate-500">
              {user?.name || 'Admin'}
            </span>
            <Link to="/" aria-label="Kembali ke Beranda" title="Kembali ke Beranda">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />} className="px-2 sm:px-3">
                <span className="hidden sm:inline">Beranda</span>
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              aria-label="Keluar"
              title="Keluar"
              leftIcon={<LogOut className="w-3.5 h-3.5" />}
              className="px-2 sm:px-3"
            >
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
