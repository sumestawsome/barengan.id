import { Link, Outlet } from 'react-router-dom';
import { Card, CardBody } from '@/components/ui/Card';

/**
 * Layout terpusat untuk halaman Login & Register di atas canvas #F4F6F9.
 */
export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#023E8A] text-white font-extrabold text-lg">
              B
            </span>
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">
              Barengan<span className="text-[#023E8A]">.id</span>
            </span>
          </Link>
          <p className="text-xs text-slate-500">
            Patungan langganan digital aman, adil, dan transparan
          </p>
        </div>

        <Card className="rounded-xl">
          <CardBody className="p-6 sm:p-7">{children || <Outlet />}</CardBody>
        </Card>
      </div>
    </div>
  );
}
