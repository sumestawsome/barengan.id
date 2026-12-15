import { FileQuestion } from 'lucide-react';
import { Link, useRoutes } from 'react-router-dom';
import DynamicSeo from '@/components/common/DynamicSeo';
import { Button, Card, CardBody, Heading, Text } from '@/components/ui';
import DevUiCatalogPage from '@/pages/dev/DevUiCatalogPage';
import { adminRoutes } from '@/routes/admin.routes';
import { customerRoutes } from '@/routes/customer.routes';

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
      <DynamicSeo title="Halaman Tidak Ditemukan" noindex />
      <Card className="max-w-md w-full rounded-xl">
        <CardBody className="text-center space-y-4 py-10">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#EBF3FE] text-[#023E8A]">
            <FileQuestion className="w-6 h-6" />
          </span>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#023E8A]">HTTP 404</p>
            <Heading as="h2">Halaman Tidak Ditemukan</Heading>
            <Text variant="muted">
              Alamat yang Anda tuju tidak tersedia atau sudah dipindahkan.
            </Text>
          </div>
          <Link to="/" className="inline-block">
            <Button variant="primary">Kembali ke Beranda</Button>
          </Link>
        </CardBody>
      </Card>
    </div>
  );
}

/**
 * [SHARED-LOCKED] Integrator routing pusat.
 * Menggabungkan /dev/ui, customerRoutes (FE-1), dan adminRoutes (FE-2).
 */
export default function AppRoutes() {
  return useRoutes([
    ...(import.meta.env.DEV ? [{ path: '/dev/ui', element: <DevUiCatalogPage /> }] : []),
    ...customerRoutes,
    ...adminRoutes,
    { path: '*', element: <NotFoundPage /> },
  ]);
}
