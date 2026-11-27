import { ArrowRight, CheckCircle2, Layers, Palette, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import DynamicSeo from '@/components/common/DynamicSeo';
import { PageContainer, SectionHeader } from '@/components/layout';
import { Alert, Badge, Button, Card, CardBody, Heading, Text } from '@/components/ui';

export function LandingPlaceholderPage() {
  return (
    <PageContainer className="space-y-8">
      <DynamicSeo
        title="Beranda"
        description="Platform patungan langganan akun digital premium berbasis pre-order yang aman dan transparan."
      />

      <Card className="p-6 sm:p-10">
        <div className="max-w-2xl space-y-4">
          <Badge variant="primary">Base Project v0.1.0-base • Siap Fork</Badge>
          <Heading as="h1">
            Patungan Akun Digital Aman, Teratur &amp; Transparan Bersama Barengan.id
          </Heading>
          <Text variant="body">
            Fondasi Vite + React 19, Clean Trust-Blue Design System (#023E8A), AuthContext, CountdownContext, dan DynamicSeo telah siap digunakan oleh FE-1 dan FE-2.
          </Text>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/dev/ui">
              <Button variant="primary" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Buka Katalog /dev/ui
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline">Halaman Login</Button>
            </Link>
            <Link to="/admin">
              <Button variant="soft">Panel Admin</Button>
            </Link>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card>
          <CardBody className="space-y-2">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#EBF3FE] text-[#023E8A]">
              <Palette className="w-5 h-5" />
            </span>
            <Heading as="h4">27 Komponen UI Siap Pakai</Heading>
            <Text variant="muted">
              FE-1 &amp; FE-2 cukup mengimpor dari @/components/ui tanpa menulis styling manual.
            </Text>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="space-y-2">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#EBF3FE] text-[#023E8A]">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <Heading as="h4">Proteksi Rute &amp; AuthContext</Heading>
            <Text variant="muted">
              Interceptor Axios otomatis menangani Bearer token, server_time, dan redirect 401.
            </Text>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="space-y-2">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#EBF3FE] text-[#023E8A]">
              <Layers className="w-5 h-5" />
            </span>
            <Heading as="h4">Modular Routes Anti-Konflik</Heading>
            <Text variant="muted">
              FE-1 bekerja di customer.routes.jsx dan FE-2 bekerja di admin.routes.jsx.
            </Text>
          </CardBody>
        </Card>
      </div>
    </PageContainer>
  );
}

export function AuthPlaceholderPage({ mode }) {
  const isLogin = mode === 'login';
  return (
    <div className="space-y-4">
      <DynamicSeo title={isLogin ? 'Masuk' : 'Daftar'} />
      <div className="space-y-1">
        <Heading as="h2">{isLogin ? 'Masuk ke Akun Anda' : 'Buat Akun Baru'}</Heading>
        <Text variant="muted">
          Halaman placeholder siap diisi implementasi form oleh FE-1 (Task FE1-01).
        </Text>
      </div>
      <Alert variant="info" title="Menunggu Implementasi FE-1">
        Hubungkan formulir ini ke useAuth().login() dan useGuestCheckoutStore.
      </Alert>
      <div className="flex items-center justify-between pt-2 text-sm">
        <Link to={isLogin ? '/register' : '/login'} className="font-semibold text-[#023E8A] hover:underline">
          {isLogin ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
        </Link>
        <Link to="/" className="text-slate-500 hover:text-slate-900">
          Ke Beranda
        </Link>
      </div>
    </div>
  );
}

export function ProtectedPlaceholderPage({ title }) {
  return (
    <PageContainer>
      <SectionHeader title={title} subtitle="Rute terproteksi siap diisi oleh FE-1." />
      <Alert variant="success" title="ProtectedRoute Aktif">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> Anda telah terautentikasi.
        </span>
      </Alert>
    </PageContainer>
  );
}

export function AdminDashboardPlaceholderPage() {
  return (
    <div className="space-y-6">
      <DynamicSeo title="Dashboard Admin" noindex />
      <SectionHeader
        eyebrow="Backpage Admin"
        title="Dashboard Operasional"
        subtitle="Rangka panel admin siap diisi oleh FE-2 pada Task FE2-01 s/d FE2-05."
      />
      <Alert variant="info" title="AdminRoute & AdminLayout Siap">
        Seluruh navigasi sidebar dan pengecekan role === &apos;admin&apos; sudah aktif.
      </Alert>
      <Card>
        <CardBody className="space-y-2">
          <Heading as="h4">Panduan Integrasi FE-2</Heading>
          <Text variant="muted">
            Tambahkan halaman kategori, produk (beserta AiProductGeneratorPanel), paket, antrean verifikasi FIFO, dan provisioning di src/routes/admin.routes.jsx.
          </Text>
        </CardBody>
      </Card>
    </div>
  );
}
