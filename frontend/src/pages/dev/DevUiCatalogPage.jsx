import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import AiProductGeneratorPanel from '@/components/ai/AiProductGeneratorPanel';
import DynamicSeo from '@/components/common/DynamicSeo';
import { PageContainer, SectionHeader } from '@/components/layout';
import {
  Accordion,
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  CopyField,
  Countdown,
  Divider,
  EmptyState,
  FileUpload,
  FormField,
  Heading,
  IconButton,
  Input,
  Modal,
  Pagination,
  PasswordInput,
  ProductCard,
  ProductImage,
  ProgressBar,
  Select,
  Skeleton,
  StatCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  Text,
  Textarea,
} from '@/components/ui';

const GROUP_STATUSES = [
  'DRAFT',
  'OPEN',
  'CLOSING',
  'WAITING_CREDENTIALS',
  'ACTIVE',
  'COMPLETED',
  'EXPIRED',
  'CANCELLED',
];

const ORDER_STATUSES = [
  'AWAITING_PAYMENT',
  'PENDING_VERIFICATION',
  'REVISION_REQUIRED',
  'PAID',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'REFUNDED',
];

const JUMP_SECTIONS = [
  { id: 'typography-buttons', label: 'Tipografi & Tombol' },
  { id: 'badges-status', label: 'Badge & 16 Status' },
  { id: 'forms-upload', label: 'Form & Upload' },
  { id: 'data-countdown', label: 'Data & Countdown' },
  { id: 'feedback-modals', label: 'Modal, Alert & Toast' },
  { id: 'layout-ai', label: 'Layout & AI Stub' },
];

/**
 * Katalog interaktif Design System Barengan.id (/dev/ui) sebagai acuan hidup FE-1 & FE-2.
 */
export default function DevUiCatalogPage() {
  const [searchVal, setSearchVal] = useState('');
  const [passwordVal, setPasswordVal] = useState('rahasia123');
  const [notesVal, setNotesVal] = useState('Catatan grup patungan Canva Pro Team.');
  const [selectedPlan, setSelectedPlan] = useState('invite');
  const [agreed, setAgreed] = useState(true);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [page, setPage] = useState(2);
  const [activeTab, setActiveTab] = useState('ringkasan');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showAlert, setShowAlert] = useState(true);

  const [fifteenMinTarget] = useState(
    () => new Date(Date.now() + 15 * 60 * 1000).toISOString()
  );
  const [threeMinCriticalTarget] = useState(
    () => new Date(Date.now() + 3 * 60 * 1000).toISOString()
  );

  return (
    <div className="min-h-screen bg-[#F4F6F9]">
      <DynamicSeo title="Design System Catalog (/dev/ui)" noindex />

      {/* Top Sticky Subheader */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/" className="inline-flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#023E8A] text-white font-extrabold text-sm">
                B
              </span>
              <span className="font-bold text-slate-900">Barengan.id UI Kit</span>
            </Link>
            <Badge variant="primary">v0.1.0-base • Clean Trust-Blue</Badge>
          </div>
          <nav className="flex flex-wrap gap-1.5">
            {JUMP_SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-[#EBF3FE] hover:text-[#023E8A] transition-colors duration-150"
              >
                {sec.label}
              </a>
            ))}
          </nav>
        </div>
      </div>

      <PageContainer className="space-y-10">
        <SectionHeader
          eyebrow="Design System Reference"
          title="Katalog Komponen Clean Flat & Friendly Rounded"
          subtitle="Seluruh halaman FE-1 dan FE-2 wajib menggunakan komponen dari @/components/ui dan @/components/layout dengan font tunggal Sora dan warna utama #023E8A."
          actions={
            <Link to="/">
              <Button variant="outline" size="sm">
                Kembali ke Beranda
              </Button>
            </Link>
          }
        />

        {/* 1. TYPOGRAPHY & BUTTONS */}
        <section id="typography-buttons" className="scroll-mt-24 space-y-4">
          <Heading as="h3">1. Tipografi Sora &amp; Varian Tombol</Heading>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <Heading as="h4">Hierarki Heading &amp; Text (tabular-nums)</Heading>
              </CardHeader>
              <CardBody className="space-y-3">
                <Heading as="h1">Heading H1 — Patungan Aman &amp; Transparan</Heading>
                <Heading as="h2">Heading H2 — Pilih Paket Langganan</Heading>
                <Heading as="h3">Heading H3 — Progres Kuota Grup</Heading>
                <Heading as="h4">Heading H4 — Detail Pesanan</Heading>
                <Divider label="Varian Teks" />
                <Text variant="body">
                  Body: Platform patungan berkonsep reservation-based group buying.
                </Text>
                <Text variant="muted">Muted: Slot ditahan selama 30 menit saat menunggu transfer.</Text>
                <Text variant="small">Small: Harga terkunci saat checkout.</Text>
                <Text variant="caption">Caption: Diperbarui otomatis setiap 15 detik.</Text>
                <Text variant="numeric">Numeric (tabular-nums): Rp 125.000 • 04:15:09 • 4/5 Slot</Text>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <Heading as="h4">Button Variants, Sizes &amp; IconButton</Heading>
              </CardHeader>
              <CardBody className="space-y-4">
                <div className="flex flex-wrap gap-2.5">
                  <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />}>
                    Gabung Grup
                  </Button>
                  <Button variant="secondary">Lihat Detail</Button>
                  <Button variant="soft" leftIcon={<Sparkles className="w-4 h-4" />}>
                    Rekomendasi AI
                  </Button>
                  <Button variant="outline" rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Lanjutkan
                  </Button>
                  <Button variant="ghost">Batal</Button>
                  <Button variant="success">Setujui Bukti</Button>
                  <Button variant="danger" leftIcon={<Trash2 className="w-4 h-4" />}>
                    Tolak Bukti
                  </Button>
                </div>

                <Divider label="Sizes & States" />
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button size="sm">Kecil (sm)</Button>
                  <Button size="md">Sedang (md)</Button>
                  <Button size="lg">Besar (lg)</Button>
                  <Button isLoading>Memproses</Button>
                  <Button disabled>Nonaktif</Button>
                </div>

                <Divider label="IconButton" />
                <div className="flex items-center gap-2.5">
                  <IconButton variant="primary" size="md" ariaLabel="Tambah item" icon={<Plus className="w-4 h-4" />} />
                  <IconButton variant="soft" size="md" ariaLabel="Notifikasi" icon={<Bell className="w-4 h-4" />} />
                  <IconButton variant="outline" size="sm" ariaLabel="Cari" icon={<Search className="w-4 h-4" />} />
                  <IconButton variant="danger" size="sm" ariaLabel="Hapus" icon={<Trash2 className="w-4 h-4" />} />
                </div>
              </CardBody>
            </Card>
          </div>
        </section>

        {/* 2. BADGES & 16 STATUS */}
        <section id="badges-status" className="scroll-mt-24 space-y-4">
          <Heading as="h3">2. Soft Tinted Pill Badge &amp; 16 Status Sistem</Heading>
          <Card>
            <CardBody className="space-y-5">
              <div>
                <Text variant="small" className="font-semibold mb-2">
                  Badge Umum (7 Varian)
                </Text>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="neutral">Netral</Badge>
                  <Badge variant="primary">Utama #023E8A</Badge>
                  <Badge variant="accent">Shared Login</Badge>
                  <Badge variant="success">Terverifikasi</Badge>
                  <Badge variant="warning">Perhatian</Badge>
                  <Badge variant="danger">Duplikat Hash</Badge>
                  <Badge variant="info">Invite Email</Badge>
                </div>
              </div>

              <Divider />

              <div>
                <Text variant="small" className="font-semibold mb-2">
                  8 Status Grup (type=&quot;group&quot;)
                </Text>
                <div className="flex flex-wrap gap-2">
                  {GROUP_STATUSES.map((status) => (
                    <StatusBadge key={status} status={status} type="group" />
                  ))}
                </div>
              </div>

              <div>
                <Text variant="small" className="font-semibold mb-2">
                  8 Status Order (type=&quot;order&quot;)
                </Text>
                <div className="flex flex-wrap gap-2">
                  {ORDER_STATUSES.map((status) => (
                    <StatusBadge key={status} status={status} type="order" />
                  ))}
                </div>
              </div>
            </CardBody>
          </Card>
        </section>

        {/* 3. FORMS & FILE UPLOAD */}
        <section id="forms-upload" className="scroll-mt-24 space-y-4">
          <Heading as="h3">3. Komponen Formulir &amp; FileUpload</Heading>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <Heading as="h4">Input, PasswordInput, Select, Textarea &amp; Checkbox</Heading>
              </CardHeader>
              <CardBody className="space-y-4">
                <FormField label="Cari Paket Produk" htmlFor="demo-search" hint="Contoh: Canva Pro, Spotify, Netflix">
                  <Input
                    id="demo-search"
                    value={searchVal}
                    onChange={(e) => setSearchVal(e.target.value)}
                    placeholder="Ketik nama aplikasi..."
                    leftAddon={<Search className="w-4 h-4" />}
                  />
                </FormField>

                <FormField label="Kata Sandi" htmlFor="demo-password" required>
                  <PasswordInput
                    id="demo-password"
                    value={passwordVal}
                    onChange={(e) => setPasswordVal(e.target.value)}
                  />
                </FormField>

                <FormField label="Tipe Akses Produk" htmlFor="demo-select">
                  <Select
                    id="demo-select"
                    value={selectedPlan}
                    onChange={(e) => setSelectedPlan(e.target.value)}
                    options={[
                      { value: 'invite', label: 'INVITE — Undangan Email Pribadi' },
                      { value: 'shared', label: 'SHARED_LOGIN — Credential Vault Bersama' },
                    ]}
                  />
                </FormField>

                <FormField label="Catatan Tambahan" htmlFor="demo-notes" error={!notesVal ? 'Catatan wajib diisi.' : ''}>
                  <Textarea
                    id="demo-notes"
                    rows={3}
                    maxLength={120}
                    value={notesVal}
                    onChange={(e) => setNotesVal(e.target.value)}
                    error={!notesVal}
                  />
                </FormField>

                <Checkbox
                  id="demo-terms"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  label="Saya menyetujui kebijakan bahwa pengembalian dana otomatis masuk 100% ke saldo dompet (tanpa withdraw)."
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <Heading as="h4">Unggah Bukti Transfer (FileUpload) &amp; CopyField</Heading>
              </CardHeader>
              <CardBody className="space-y-5">
                <FormField label="Unggah Bukti Pembayaran" required hint="Simulasi preview gambar atau berkas PDF lokal.">
                  <FileUpload file={uploadedFile} onChange={setUploadedFile} />
                </FormField>

                <Divider label="CopyField Standar & Masked" />

                <CopyField label="Nominal Transfer Tepat" value="Rp 25.000" />
                <CopyField label="Password Credential Vault (Masked)" value="BrgDemo#2026!" masked />
              </CardBody>
            </Card>
          </div>
        </section>

        {/* 4. DATA DISPLAY, COUNTDOWN & PAGINATION */}
        <section id="data-countdown" className="scroll-mt-24 space-y-4">
          <Heading as="h3">4. Data Display, Countdown Context, ProgressBar &amp; Table</Heading>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Antrean Verifikasi"
              value="6"
              subtitle="Order menunggu cek mutasi"
              trend="Prioritas FIFO"
              icon={<CreditCard className="w-5 h-5" />}
            />
            <StatCard
              title="Grup Aktif"
              value="14"
              subtitle="Layanan sedang berjalan"
              trend="98% sehat"
              icon={<Users className="w-5 h-5" />}
            />
            <StatCard
              title="Saldo Dompet Demo"
              value="Rp 500.000"
              subtitle="Kredit belanja terverifikasi"
              icon={<Wallet className="w-5 h-5" />}
            />
            <StatCard
              title="Paket Tersedia"
              value="12"
              subtitle="4 Kategori aktif"
              icon={<Layers className="w-5 h-5" />}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <Heading as="h4">Live Countdown (1 Global Ticker) &amp; ProgressBar</Heading>
              </CardHeader>
              <CardBody className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <Text variant="small" className="font-semibold">
                    Batas Hold Normal (15 Menit):
                  </Text>
                  <Countdown targetTime={fifteenMinTarget} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <Text variant="small" className="font-semibold">
                    Batas Kritis (&lt; 5 Menit — Pill Merah):
                  </Text>
                  <Countdown targetTime={threeMinCriticalTarget} />
                </div>

                <ProgressBar value={4} max={5} label="4/5 Slot Terisi" showRatio />
                <ProgressBar value={5} max={5} label="5/5 Slot Penuh" showRatio />
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <Heading as="h4">Tabs &amp; Skeleton Loader</Heading>
              </CardHeader>
              <CardBody>
                <Tabs
                  activeTab={activeTab}
                  onChange={setActiveTab}
                  tabs={[
                    {
                      key: 'ringkasan',
                      label: 'Ringkasan',
                      badge: 3,
                      content: (
                        <Text variant="muted">
                          Tab ini menggunakan mode controlled dan aksen garis bawah Deep Trust Blue (#023E8A).
                        </Text>
                      ),
                    },
                    {
                      key: 'skeleton',
                      label: 'Skeleton Loading',
                      content: (
                        <div className="space-y-2.5">
                          <Skeleton className="h-5 w-2/3" />
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-4 w-5/6" />
                        </div>
                      ),
                    },
                  ]}
                />
              </CardBody>
            </Card>
          </div>

          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Kode Grup</TableHeader>
                <TableHeader>Produk &amp; Paket</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Kuota</TableHeader>
                <TableHeader>Harga / Slot</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell className="font-semibold tabular-nums">GRP-CNV-010</TableCell>
                <TableCell>Canva Pro Team — 1 Bulan (Invite)</TableCell>
                <TableCell>
                  <StatusBadge status="OPEN" type="group" />
                </TableCell>
                <TableCell className="tabular-nums">4/5</TableCell>
                <TableCell className="font-semibold tabular-nums">Rp 25.000</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold tabular-nums">GRP-NFX-004</TableCell>
                <TableCell>Netflix UHD — 1 Bulan (Shared Login)</TableCell>
                <TableCell>
                  <StatusBadge status="WAITING_CREDENTIALS" type="group" />
                </TableCell>
                <TableCell className="tabular-nums">4/4</TableCell>
                <TableCell className="font-semibold tabular-nums">Rp 45.000</TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <Pagination currentPage={page} totalPages={5} onPageChange={setPage} />
        </section>

        {/* 5. FEEDBACK: MODAL, CONFIRM, ALERT, EMPTY STATE & TOAST */}
        <section id="feedback-modals" className="scroll-mt-24 space-y-4">
          <Heading as="h3">5. Feedback: Alert, Modal, ConfirmDialog, EmptyState &amp; Toast</Heading>

          <div className="space-y-3">
            {showAlert ? (
              <Alert variant="info" title="Informasi Masa Tenggang CLOSING" onClose={() => setShowAlert(false)}>
                Pembayaran yang diunggah sebelum batas waktu grup akan tetap diproses admin selama masa tenggang 12 jam.
              </Alert>
            ) : null}
            <Alert variant="success" title="Pembayaran Terverifikasi">
              Pesanan Anda sudah lunas. Kredensial akan muncul segera setelah grup aktif.
            </Alert>
            <Alert variant="warning" title="Perlu Revisi Bukti Transfer">
              Foto struk terlihat buram. Silakan unggah ulang sebelum waktu revisi 2 jam berakhir.
            </Alert>
            <Alert variant="danger" title="Konflik Kepentingan Diblokir">
              Admin dilarang memverifikasi dan menyetujui bukti pembayaran dari order miliknya sendiri.
            </Alert>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <Heading as="h4">Uji Interaktif Modal, ConfirmDialog &amp; Toast</Heading>
              </CardHeader>
              <CardBody className="flex flex-wrap gap-3">
                <Button variant="primary" onClick={() => setModalOpen(true)}>
                  Buka Modal Detail
                </Button>
                <Button variant="danger" onClick={() => setConfirmOpen(true)}>
                  Buka ConfirmDialog
                </Button>
                <Button
                  variant="success"
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => toast.success('Transaksi berhasil diproses!')}
                >
                  Toast Sukses
                </Button>
                <Button variant="outline" onClick={() => toast.error('Kuota grup baru saja penuh (409).')}>
                  Toast Error
                </Button>
              </CardBody>
              <CardFooter>
                <Text variant="small">
                  Modal mendukung penutupan via tombol Escape atau klik area backdrop.
                </Text>
              </CardFooter>
            </Card>

            <EmptyState
              title="Belum ada riwayat pesanan"
              description="Anda belum bergabung dengan grup patungan mana pun. Jelajahi katalog untuk memulai."
              action={
                <Button variant="primary" size="sm">
                  Jelajahi Katalog
                </Button>
              }
            />
          </div>
        </section>

        {/* 6. REFINED PATTERNS: PRODUCT CARD, PRODUCT IMAGE, ACCORDION & AI STUB */}
        <section id="layout-ai" className="scroll-mt-24 space-y-6">
          <Heading as="h3">6. Kartu Produk, Accordion FAQ &amp; Stub AI</Heading>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <Heading as="h4">ProductCard &amp; ProductImage Fallback</Heading>
              </CardHeader>
              <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ProductCard
                  product={{
                    id: 101,
                    slug: 'spotify-family-demo',
                    name: 'Spotify Family',
                    category: { name: 'Musik' },
                    short_description: 'Nikmati musik bebas iklan dengan kuota patungan terverifikasi.',
                    plans: [
                      { id: 1, name: '1 Bulan', price_per_slot: 24000, duration_days: 30, access_type: 'INVITE', is_active: true },
                    ],
                    open_groups_count: 2,
                  }}
                />
                <div className="space-y-2">
                  <ProductImage alt="YouTube Premium" />
                  <Text variant="caption">
                    Aspect-locked 4:3 dengan object-contain dan fallback inisial Clean Flat ketika thumbnail kosong atau gagal dimuat.
                  </Text>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <Heading as="h4">Accordion FAQ Aksesibel</Heading>
              </CardHeader>
              <CardBody>
                <Accordion
                  defaultOpenIds={['faq-1']}
                  items={[
                    {
                      id: 'faq-1',
                      title: 'Bagaimana cara kerja escrow dompet Barengan.id?',
                      content: 'Pembayaran ditahan sementara dan jika grup dibatalkan sebelum aktif, saldo kembali 100% ke Dompet Saya secara otomatis.',
                    },
                    {
                      id: 'faq-2',
                      title: 'Apa perbedaan INVITE dan SHARED_LOGIN?',
                      content: 'INVITE mengirim undangan ke email pribadimu, sedangkan SHARED_LOGIN menyediakan kredensial aman melalui Vault terenkripsi.',
                    },
                  ]}
                />
              </CardBody>
            </Card>
          </div>

          <AiProductGeneratorPanel onApplyDraft={() => toast('Stub AI dipanggil.')} />
        </section>
      </PageContainer>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Detail Grup Patungan #GRP-CNV-010"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Tutup
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setModalOpen(false);
                toast.success('Aksi modal dijalankan!');
              }}
            >
              Konfirmasi
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Text variant="body">
            Contoh isi modal clean flat dengan sudut membulat 12px (rounded-xl) dan garis pemisah halus.
          </Text>
          <CopyField label="Kode Grup" value="GRP-CNV-010" />
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          toast.success('Tindakan dikonfirmasi.');
        }}
        title="Batalkan Grup Patungan?"
        description="Seluruh order berstatus PAID di dalam grup ini akan menerima pengembalian dana otomatis 100% ke saldo dompet."
        confirmLabel="Ya, Batalkan Grup"
      />
    </div>
  );
}
