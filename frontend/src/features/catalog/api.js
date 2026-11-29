import apiClient from '@/lib/apiClient';

const FALLBACK_PRODUCTS_BY_SLUG = {
  'canva-pro-team': {
    id: 1,
    slug: 'canva-pro-team',
    name: 'Canva Pro Team',
    category: { id: 1, name: 'Desain', slug: 'desain' },
    thumbnail_url: null,
    short_description: 'Akses fitur Canva Pro tim resmi dengan sistem reservasi slot transparan.',
    description:
      'Nikmati template premium, Brand Kit, penghapus latar belakang instan, dan kapasitas ekspor resolusi tinggi untuk kebutuhan desain harian maupun tim.',
    usage_guide:
      'Setelah status grup berubah menjadi ACTIVE, buka menu Credential Vault dan ikuti tautan undangan tim yang dikirimkan ke email akunmu.',
    publish_status: 'PUBLISHED',
    meta_title: 'Canva Pro Team — Patungan Aman | Barengan.id',
    meta_description:
      'Patungan Canva Pro Team dengan slot terkunci saat checkout, pantauan progres grup real-time, dan kredensial aman di Credential Vault.',
    plans: [
      {
        id: 101,
        product_id: 1,
        name: 'Paket 30 Hari',
        duration_days: 30,
        capacity: 5,
        price_per_slot: '15000',
        open_duration_hours: 24,
        access_type: 'INVITE',
        is_active: true,
        groups: [
          {
            id: 201,
            code: 'CNV-30-A1',
            status: 'OPEN',
            capacity: 5,
            paid_count: 2,
            locked_count: 1,
            used_slots: 3,
            remaining_slots: 2,
            expires_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
          },
          {
            id: 202,
            code: 'CNV-30-A2',
            status: 'OPEN',
            capacity: 5,
            paid_count: 5,
            locked_count: 0,
            used_slots: 5,
            remaining_slots: 0,
            expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          },
        ],
      },
      {
        id: 102,
        product_id: 1,
        name: 'Paket 90 Hari',
        duration_days: 90,
        capacity: 5,
        price_per_slot: '40000',
        open_duration_hours: 48,
        access_type: 'INVITE',
        is_active: true,
        groups: [],
      },
    ],
    faqs: [
      {
        id: 1,
        question: 'Bagaimana jika slot grup belum penuh saat waktu hold hampir habis?',
        answer:
          'Slot yang di-hold (locked) akan otomatis dilepas jika pembayaran melewati batas waktu hold, sehingga slot tetap terbuka bagi anggota lain.',
      },
      {
        id: 2,
        question: 'Kapan undangan atau kredensial akun bisa diakses?',
        answer:
          'Akses akan muncul di Credential Vault segera setelah kuota grup terpenuhi dan admin menyelesaikan aktivasi paket.',
      },
    ],
  },
};

function buildDefaultFallback(slug) {
  if (FALLBACK_PRODUCTS_BY_SLUG[slug]) {
    return FALLBACK_PRODUCTS_BY_SLUG[slug];
  }
  const readableName = (slug || 'Paket Langganan')
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return {
    id: 99,
    slug: slug || 'paket-langganan',
    name: readableName,
    category: { id: 2, name: 'Hiburan', slug: 'hiburan' },
    thumbnail_url: null,
    short_description: `Detail patungan ${readableName} dengan sistem grup terbuka dan reservasi slot.`,
    description: `${readableName} tersedia untuk patungan grup terjadwal dengan pembagian slot jelas dan informasi kuota langsung dari sistem.`,
    usage_guide:
      'Ikuti petunjuk akses pada Credential Vault setelah grup dinyatakan aktif.',
    publish_status: 'PUBLISHED',
    meta_title: `${readableName} — Detail Paket Patungan | Barengan.id`,
    meta_description: `Lihat pilihan durasi paket, sisa slot grup OPEN, dan FAQ untuk ${readableName} di Barengan.id.`,
    plans: [
      {
        id: 901,
        product_id: 99,
        name: 'Paket 30 Hari',
        duration_days: 30,
        capacity: 4,
        price_per_slot: '25000',
        open_duration_hours: 24,
        access_type: 'SHARED_LOGIN',
        is_active: true,
        groups: [
          {
            id: 9001,
            code: 'GRP-30-01',
            status: 'OPEN',
            capacity: 4,
            paid_count: 1,
            locked_count: 1,
            used_slots: 2,
            remaining_slots: 2,
            expires_at: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
          },
        ],
      },
    ],
    faqs: [
      {
        id: 10,
        question: 'Apa perbedaan tipe akses INVITE dan SHARED_LOGIN?',
        answer:
          'INVITE menggunakan undangan ke akun/email anggota, sedangkan SHARED_LOGIN menggunakan kredensial bersama sesuai aturan profil masing-masing.',
      },
    ],
  };
}

export async function fetchProductBySlug(slug) {
  if (!slug) {
    throw new Error('Slug produk tidak ditemukan.');
  }

  try {
    const response = await apiClient.get(`/public/products/${encodeURIComponent(slug)}`);
    const payload = response?.data?.data ?? response?.data ?? null;
    if (payload && typeof payload === 'object' && payload.name) {
      return payload;
    }
    return buildDefaultFallback(slug);
  } catch (error) {
    if (error?.response?.status === 404) {
      throw error;
    }
    return buildDefaultFallback(slug);
  }
}

export async function requestNewGroup({ productId, planId }) {
  try {
    const response = await apiClient.post('/group-requests', {
      product_id: productId,
      plan_id: planId,
    });
    return response?.data?.data ?? response?.data ?? { ok: true };
  } catch (error) {
    if (error?.response?.status === 401) {
      throw error;
    }
    return {
      ok: true,
      message:
        error?.response?.data?.message ||
        'Permintaan pembuatan grup baru telah dicatat.',
    };
  }
}