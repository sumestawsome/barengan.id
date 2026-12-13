import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MailCheck,
  ShieldAlert,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CopyField,
  EmptyState,
  Heading,
  Skeleton,
  StatusBadge,
  Text,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import PageContainer from '@/components/layout/PageContainer';
import apiClient from '@/lib/apiClient';

function resolveVaultErrorMessage(err) {
  const status = err?.response?.status;
  const data = err?.response?.data;

  if (status === 422 && data?.errors && typeof data.errors === 'object') {
    const firstFieldErrors = Object.values(data.errors).flat().filter(Boolean);
    if (firstFieldErrors.length > 0) {
      return String(firstFieldErrors[0]);
    }
  }

  if (status === 409) {
    return (
      data?.message ||
      'Terjadi konflik status pesanan atau kredensial. Muat ulang halaman lalu coba kembali.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Anda tidak memiliki izin untuk membuka kredensial pesanan ini.'
    );
  }

  return (
    data?.message ||
    err?.message ||
    'Data kredensial tidak dapat dimuat dari server.'
  );
}

async function fetchVaultData(orderId) {
  const response = await apiClient.get(`/vault/orders/${orderId}`);
  return response?.data?.data ?? response?.data ?? null;
}

export default function VaultPage() {
  const { orderId: paramOrderId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const orderId =
    paramOrderId || searchParams.get('orderId') || searchParams.get('order') || '';

  const [isRevealed, setIsRevealed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const clearVaultCacheAndState = useCallback(
    (targetOrderId) => {
      setIsRevealed(false);
      setShowPassword(false);
      if (targetOrderId) {
        queryClient.removeQueries({ queryKey: ['vault', targetOrderId] });
      }
      queryClient.removeQueries({ queryKey: ['vault'] });
    },
    [queryClient]
  );

  // Bersihkan state & cache kredensial saat orderId berubah atau meninggalkan halaman
  useEffect(() => {
    return () => {
      clearVaultCacheAndState(orderId);
    };
  }, [orderId, clearVaultCacheAndState]);

  const {
    data: vaultData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['vault', orderId],
    queryFn: () => fetchVaultData(orderId),
    enabled: Boolean(orderId) && isRevealed,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });

  const vaultView = useMemo(() => {
    const orderObj = vaultData?.order || {};
    const groupObj = vaultData?.group || orderObj?.group || {};
    const planObj = groupObj?.plan || orderObj?.plan || {};
    const productObj = planObj?.product || orderObj?.product || {};

    const groupStatus = String(
      vaultData?.group_status ||
        groupObj?.status ||
        orderObj?.group_status ||
        'WAITING_CREDENTIALS'
    ).toUpperCase();

    const accessType = String(
      vaultData?.access_type ||
        planObj?.access_type ||
        productObj?.access_type ||
        'SHARED_LOGIN'
    ).toUpperCase();

    const credentials = vaultData?.credentials || vaultData?.credential || {};
    const inviteInfo =
      vaultData?.invite_info || vaultData?.inviteInfo || credentials?.invite_info || {};

    return {
      orderCode: orderObj?.order_code || orderObj?.order_number || `#${orderId}`,
      productName: productObj?.name || vaultData?.product_name || 'Paket Patungan',
      planName: planObj?.name || vaultData?.plan_name || '',
      groupCode: groupObj?.code || vaultData?.group_code || '-',
      groupStatus,
      accessType,
      slaText:
        vaultData?.sla_message ||
        groupObj?.credential_sla ||
        'Estimasi proses penyiapan kredensial/undangan 24–48 jam setelah grup aktif atau terverifikasi.',
      loginEmail:
        credentials?.account_email ||
        credentials?.email ||
        credentials?.username ||
        vaultData?.account_email ||
        vaultData?.email ||
        '-',
      passwordPlaintext:
        credentials?.password ||
        credentials?.secret ||
        vaultData?.password ||
        '',
      profileLabel:
        vaultData?.profile_label ||
        credentials?.profile_label ||
        vaultData?.slot_label ||
        'Profil Milik Anda',
      inviteEmail:
        inviteInfo?.invite_email ||
        inviteInfo?.email ||
        vaultData?.invite_email ||
        orderObj?.invite_email ||
        '-',
      inviteStatus: String(
        inviteInfo?.status ||
          inviteInfo?.invite_status ||
          vaultData?.invite_status ||
          orderObj?.invite_status ||
          'PENDING'
      ).toUpperCase(),
      activationGuide:
        inviteInfo?.usage_guide ||
        inviteInfo?.activation_guide ||
        inviteInfo?.guide ||
        vaultData?.activation_guide ||
        productObj?.usage_guide ||
        'Buka email undangan dari penyedia layanan, lalu terima undangan menggunakan alamat email yang terdaftar.',
    };
  }, [vaultData, orderId]);

  const handleToggleReveal = async () => {
    if (!orderId) return;

    if (!isRevealed) {
      setShowPassword(false);
      setIsRevealed(true);
      await refetch();
    } else {
      clearVaultCacheAndState(orderId);
    }
  };

  if (!orderId) {
    return (
      <PageContainer className="py-10">
        <DynamicSeo title="Credential Vault — Barengan.id" noindex />
        <EmptyState
          title="ID Pesanan tidak ditemukan"
          description="Pilih pesanan aktif terlebih dahulu dari halaman daftar pesanan untuk membuka Credential Vault."
          action={
            <Button type="button" onClick={() => navigate('/orders')}>
              Kembali ke Daftar Pesanan
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-6 py-6">
      <DynamicSeo title={`Credential Vault ${vaultView.orderCode} — Barengan.id`} noindex />

      <div className="flex flex-wrap items-start justify-between gap-3 sm:items-center">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              clearVaultCacheAndState(orderId);
              navigate(`/dashboard/orders/${orderId}`);
            }}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Detail Pesanan
          </Button>
          <div className="min-w-0 flex-1">
            <Heading as="h1" className="break-words text-xl font-bold text-slate-900 sm:text-2xl">
              Credential Vault — {vaultView.orderCode}
            </Heading>
            <Text className="break-words text-sm text-slate-600">
              {vaultView.productName}
              {vaultView.planName ? ` • ${vaultView.planName}` : ''} • Grup {vaultView.groupCode}
            </Text>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge>{vaultView.accessType}</Badge>
          {isRevealed && vaultData ? <StatusBadge status={vaultView.groupStatus} /> : null}
        </div>
      </div>

      <Alert variant="info" title="Keamanan Kredensial Tanpa Cache">
        <div className="flex items-start gap-2 text-xs">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Kredensial didekripsi dari server secara langsung dan dibersihkan otomatis saat
            Vault ditutup, pesanan diganti, atau halaman ditinggalkan (tanpa localStorage/Zustand).
          </span>
        </div>
      </Alert>

      <Card className="border border-slate-200 shadow-none">
        <CardBody className="space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#023E8A]" />
              <Heading as="h2" className="text-base font-semibold text-slate-900">
                Akses Akun &amp; Undangan Patungan
              </Heading>
            </div>

            <Button type="button" onClick={handleToggleReveal} disabled={isLoading}>
              {isRevealed ? (
                <>
                  <EyeOff className="mr-1.5 h-4 w-4" />
                  Tutup &amp; Bersihkan Vault
                </>
              ) : (
                <>
                  <Eye className="mr-1.5 h-4 w-4" />
                  Buka &amp; Dekripsi Kredensial
                </>
              )}
            </Button>
          </div>

          {!isRevealed ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center">
              <Lock className="mx-auto h-7 w-7 text-slate-500" />
              <Heading as="h3" className="mt-2 text-sm font-semibold text-slate-900">
                Vault Terkunci
              </Heading>
              <Text className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                Klik tombol &ldquo;Buka &amp; Dekripsi Kredensial&rdquo; untuk mengambil data
                akses terbaru langsung dari server.
              </Text>
            </div>
          ) : isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : isError ? (
            <Alert variant="danger" title="Gagal Membuka Vault">
              {resolveVaultErrorMessage(error)}
            </Alert>
          ) : vaultView.groupStatus === 'WAITING_CREDENTIALS' ? (
            <Alert
              variant="warning"
              title="Kredensial Masih Menunggu Penyiapan (WAITING_CREDENTIALS)"
            >
              <div className="space-y-1 text-xs">
                <p>
                  Grup <strong className="font-semibold">{vaultView.groupCode}</strong> masih dalam
                  tahap penyiapan akses oleh admin/host.
                </p>
                <p className="font-semibold">{vaultView.slaText}</p>
              </div>
            </Alert>
          ) : vaultView.accessType === 'INVITE' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex min-w-0 items-center gap-2">
                  <MailCheck className="h-4 w-4 shrink-0 text-[#023E8A]" />
                  <div className="min-w-0">
                    <Text className="text-xs text-slate-500">Email Undangan Terdaftar</Text>
                    <Text className="break-all text-sm font-semibold text-slate-900">
                      {vaultView.inviteEmail}
                    </Text>
                  </div>
                </div>
                <Badge>{vaultView.inviteStatus}</Badge>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <Heading as="h3" className="text-sm font-semibold text-slate-900">
                  Panduan Aktivasi Undangan
                </Heading>
                <Text className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                  {vaultView.activationGuide}
                </Text>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <Text className="text-xs text-slate-500">Profil / Slot Milik Anda</Text>
                <Text className="mt-0.5 text-sm font-semibold text-slate-900">
                  {vaultView.profileLabel}
                </Text>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <CopyField label="Email Akun Login" value={vaultView.loginEmail} />

                <div className="space-y-2 rounded-xl border border-slate-200 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Text className="text-xs font-medium text-slate-600">Password Akun</Text>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? (
                        <>
                          <EyeOff className="mr-1 h-3.5 w-3.5" />
                          Sembunyikan
                        </>
                      ) : (
                        <>
                          <Eye className="mr-1 h-3.5 w-3.5" />
                          Reveal
                        </>
                      )}
                    </Button>
                  </div>

                  {showPassword ? (
                    <CopyField
                      label="Password (Plaintext)"
                      value={vaultView.passwordPlaintext || '-'}
                    />
                  ) : (
                    <Text className="font-mono text-sm font-semibold tracking-widest text-slate-800">
                      ••••••••••••
                    </Text>
                  )}
                </div>
              </div>

              <Alert variant="danger" title="Larangan Mengubah Password">
                <div className="flex items-start gap-2 text-xs">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Dilarang mengubah password atau informasi keamanan akun bersama (SHARED_LOGIN).
                    Gunakan hanya profil yang telah ditetapkan untukmu.
                  </span>
                </div>
              </Alert>
            </div>
          )}
        </CardBody>
      </Card>
    </PageContainer>
  );
}