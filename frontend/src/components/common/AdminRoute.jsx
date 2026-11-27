import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import Button from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import Skeleton from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthContext';

/**
 * Mengamankan rute khusus Backpage Admin (role === 'admin').
 */
export default function AdminRoute({ children }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
        <Card className="max-w-md w-full rounded-xl">
          <CardBody className="text-center space-y-4 py-8">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-red-50 text-red-600">
              <ShieldAlert className="w-6 h-6" />
            </span>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-red-600">HTTP 403</p>
              <h1 className="text-xl font-bold text-slate-900">Akses Ditolak</h1>
              <p className="text-sm text-slate-600">
                Halaman Backpage ini hanya dapat diakses oleh akun dengan peran Administrator.
              </p>
            </div>
            <Link to="/" className="inline-block">
              <Button variant="primary">Kembali ke Beranda</Button>
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  return children;
}
