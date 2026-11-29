import { useMemo, useState } from 'react';
import {
  useAdminPlans,
  useAdminProducts,
  useCreateAdminPlan,
  useUpdateAdminPlan,
  useDeleteAdminPlan,
} from '@/features/admin-master/hooks';

const EMPTY_FORM = {
  product_id: '',
  name: '',
  duration_days: 30,
  capacity: 4,
  price_per_slot: 0,
  open_duration_hours: 24,
  access_type: 'INVITE',
  is_active: true,
};

function formatRupiah(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export default function AdminPlansPage() {
  const { data: plans = [], isLoading: isLoadingPlans } = useAdminPlans();
  const { data: products = [] } = useAdminProducts();

  const createPlan = useCreateAdminPlan();
  const updatePlan = useUpdateAdminPlan();
  const deletePlan = useDeleteAdminPlan();

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [selectedProductFilter, setSelectedProductFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const productMap = useMemo(() => {
    const map = {};
    for (const item of products) {
      if (item?.id !== undefined) {
        map[String(item.id)] = item.name || item.title || `Produk #${item.id}`;
      }
    }
    return map;
  }, [products]);

  const filteredPlans = useMemo(() => {
    return plans.filter((plan) => {
      const matchesProduct =
        selectedProductFilter === 'ALL' ||
        String(plan.product_id ?? plan.product?.id ?? '') === String(selectedProductFilter);

      const q = searchQuery.trim().toLowerCase();
      const productName = (
        plan.product?.name ||
        productMap[String(plan.product_id ?? plan.product?.id ?? '')] ||
        ''
      ).toLowerCase();
      const planName = String(plan.name || '').toLowerCase();

      const matchesSearch = !q || planName.includes(q) || productName.includes(q);
      return matchesProduct && matchesSearch;
    });
  }, [plans, selectedProductFilter, searchQuery, productMap]);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function handleEdit(plan) {
    setEditingId(plan.id);
    setForm({
      product_id: String(plan.product_id ?? plan.product?.id ?? ''),
      name: plan.name ?? '',
      duration_days: Number(plan.duration_days ?? 30),
      capacity: Number(plan.capacity ?? 4),
      price_per_slot: Number(plan.price_per_slot ?? 0),
      open_duration_hours: Number(plan.open_duration_hours ?? 24),
      access_type: plan.access_type === 'SHARED_LOGIN' ? 'SHARED_LOGIN' : 'INVITE',
      is_active: Boolean(plan.is_active ?? true),
    });
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        type === 'checkbox'
          ? checked
          : ['duration_days', 'capacity', 'price_per_slot', 'open_duration_hours'].includes(name)
            ? Number(value)
            : value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.product_id || !form.name.trim()) return;

    const payload = {
      product_id: Number(form.product_id),
      name: form.name.trim(),
      duration_days: Number(form.duration_days),
      capacity: Number(form.capacity),
      price_per_slot: Number(form.price_per_slot),
      open_duration_hours: Number(form.open_duration_hours),
      access_type: form.access_type,
      is_active: Boolean(form.is_active),
    };

    if (editingId) {
      await updatePlan.mutateAsync({ id: editingId, payload });
    } else {
      await createPlan.mutateAsync(payload);
    }
    resetForm();
  }

  async function handleToggleActive(plan) {
    await updatePlan.mutateAsync({
      id: plan.id,
      payload: {
        product_id: Number(plan.product_id ?? plan.product?.id),
        name: plan.name,
        duration_days: Number(plan.duration_days),
        capacity: Number(plan.capacity),
        price_per_slot: Number(plan.price_per_slot),
        open_duration_hours: Number(plan.open_duration_hours),
        access_type: plan.access_type || 'INVITE',
        is_active: !Boolean(plan.is_active),
      },
    });
  }

  async function handleDelete(planId) {
    await deletePlan.mutateAsync(planId);
    if (editingId === planId) {
      resetForm();
    }
  }

  const isSubmitting = createPlan.isPending || updatePlan.isPending;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Manajemen Paket Langganan (Plans)
          </h1>
          <p className="text-sm text-slate-500">
            Atur harga per slot, kapasitas, durasi paket, tipe akses, dan status aktif paket per produk.
          </p>
        </div>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal Edit
          </button>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Produk *
          </label>
          <select
            name="product_id"
            value={form.product_id}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
          >
            <option value="">-- Pilih Produk --</option>
            {products.map((product) => (
              <option key={product.id} value={String(product.id)}>
                {product.name || product.title || `Produk #${product.id}`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Nama Paket *
          </label>
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Contoh: Paket 1 Bulan Sharing"
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Durasi (Hari) *
          </label>
          <input
            type="number"
            name="duration_days"
            min={1}
            value={form.duration_days}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Kapasitas Slot *
          </label>
          <input
            type="number"
            name="capacity"
            min={1}
            value={form.capacity}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Harga per Slot (Rp) *
          </label>
          <input
            type="number"
            name="price_per_slot"
            min={0}
            value={form.price_per_slot}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Durasi Buka Grup (Jam) *
          </label>
          <input
            type="number"
            name="open_duration_hours"
            min={1}
            value={form.open_duration_hours}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Tipe Akses *
          </label>
          <select
            name="access_type"
            value={form.access_type}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
          >
            <option value="INVITE">INVITE</option>
            <option value="SHARED_LOGIN">SHARED_LOGIN</option>
          </select>
        </div>

        <div className="flex items-end justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 py-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              name="is_active"
              checked={Boolean(form.is_active)}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-300 text-[#023E8A] focus:ring-[#023E8A]"
            />
            Aktif (is_active)
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-[#023E8A] px-4 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-50"
          >
            {isSubmitting
              ? 'Menyimpan...'
              : editingId
                ? 'Simpan Perubahan'
                : 'Tambah Paket'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama paket atau produk..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 sm:max-w-xs focus:border-[#023E8A] focus:outline-none"
          />

          <select
            value={selectedProductFilter}
            onChange={(e) => setSelectedProductFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 sm:max-w-xs focus:border-[#023E8A] focus:outline-none"
          >
            <option value="ALL">Semua Produk</option>
            {products.map((product) => (
              <option key={product.id} value={String(product.id)}>
                {product.name || product.title || `Produk #${product.id}`}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Produk</th>
                <th className="px-3 py-2.5">Nama Paket</th>
                <th className="px-3 py-2.5">Durasi</th>
                <th className="px-3 py-2.5">Kapasitas</th>
                <th className="px-3 py-2.5">Harga / Slot</th>
                <th className="px-3 py-2.5">Buka Grup</th>
                <th className="px-3 py-2.5">Akses</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoadingPlans ? (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-slate-500">
                    Memuat data paket langganan...
                  </td>
                </tr>
              ) : filteredPlans.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-slate-500">
                    Belum ada paket langganan yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredPlans.map((plan) => {
                  const prodId = plan.product_id ?? plan.product?.id ?? '';
                  const prodName =
                    plan.product?.name ||
                    productMap[String(prodId)] ||
                    `Produk #${prodId}`;
                  const active = Boolean(plan.is_active);

                  return (
                    <tr key={plan.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 font-medium text-slate-800">{prodName}</td>
                      <td className="px-3 py-2.5 text-slate-900">{plan.name}</td>
                      <td className="px-3 py-2.5 text-slate-700">{plan.duration_days} hari</td>
                      <td className="px-3 py-2.5 text-slate-700">{plan.capacity} slot</td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        {formatRupiah(plan.price_per_slot)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {plan.open_duration_hours} jam
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {plan.access_type}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(plan)}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleEdit(plan)}
                          className="mr-2 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(plan.id)}
                          disabled={deletePlan.isPending}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
