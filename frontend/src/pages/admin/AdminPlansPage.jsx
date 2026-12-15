import { useMemo, useState } from 'react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card, { CardBody } from '@/components/ui/Card';
import FormField from '@/components/ui/FormField';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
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

const ACCESS_TYPE_OPTIONS = [
  { value: 'INVITE', label: 'INVITE' },
  { value: 'SHARED_LOGIN', label: 'SHARED_LOGIN' },
];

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

  const productOptions = useMemo(() => {
    return products.map((product) => ({
      value: String(product.id),
      label: product.name || product.title || `Produk #${product.id}`,
    }));
  }, [products]);

  const filterProductOptions = useMemo(() => {
    return [{ value: 'ALL', label: 'Semua Produk' }, ...productOptions];
  }, [productOptions]);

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
        is_active: !plan.is_active,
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
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Manajemen Paket Langganan (Plans)
          </h1>
          <p className="text-sm text-slate-500">
            Atur harga per slot, kapasitas, durasi paket, tipe akses, dan status aktif paket per produk.
          </p>
        </div>
        {editingId && (
          <Button
            type="button"
            variant="secondary"
            className="shadow-none"
            onClick={resetForm}
          >
            Batal Edit
          </Button>
        )}
      </div>

      <Card className="shadow-none">
        <CardBody>
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
          >
            <FormField label="Produk">
              <Select
                name="product_id"
                value={form.product_id}
                onChange={handleChange}
                options={[{ value: '', label: '-- Pilih Produk --' }, ...productOptions]}
              />
            </FormField>

            <FormField label="Nama Paket">
              <Input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Contoh: Paket 1 Bulan Sharing"
              />
            </FormField>

            <FormField label="Durasi (Hari)">
              <Input
                type="number"
                name="duration_days"
                min={1}
                value={form.duration_days}
                onChange={handleChange}
              />
            </FormField>

            <FormField label="Kapasitas Slot">
              <Input
                type="number"
                name="capacity"
                min={1}
                value={form.capacity}
                onChange={handleChange}
              />
            </FormField>

            <FormField label="Harga per Slot (Rp)">
              <Input
                type="number"
                name="price_per_slot"
                min={0}
                value={form.price_per_slot}
                onChange={handleChange}
              />
            </FormField>

            <FormField label="Durasi Buka Grup (Jam)">
              <Input
                type="number"
                name="open_duration_hours"
                min={1}
                value={form.open_duration_hours}
                onChange={handleChange}
              />
            </FormField>

            <FormField label="Tipe Akses">
              <Select
                name="access_type"
                value={form.access_type}
                onChange={handleChange}
                options={ACCESS_TYPE_OPTIONS}
              />
            </FormField>

            <div className="flex items-end justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 py-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  name="is_active"
                  checked={Boolean(form.is_active)}
                  onChange={handleChange}
                  className="h-4 w-4 rounded border-slate-300 text-[#023E8A] focus:ring-[#023E8A]"
                />
                Aktif
              </label>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="shadow-none"
              >
                {isSubmitting
                  ? 'Menyimpan...'
                  : editingId
                    ? 'Simpan Perubahan'
                    : 'Tambah Paket'}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card className="shadow-none">
        <CardBody>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama paket atau produk..."
              />
            </div>

            <div className="w-full sm:max-w-xs">
              <Select
                value={selectedProductFilter}
                onChange={(e) => setSelectedProductFilter(e.target.value)}
                options={filterProductOptions}
              />
            </div>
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
                          <Badge variant="default">{plan.access_type}</Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(plan)}
                            title={active ? 'Klik untuk nonaktifkan paket' : 'Klik untuk aktifkan paket'}
                            className="inline-flex cursor-pointer items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#023E8A]/40"
                          >
                            <Badge variant={active ? 'success' : 'default'}>
                              {active ? 'Aktif' : 'Nonaktif'}
                            </Badge>
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              className="shadow-none"
                              onClick={() => handleEdit(plan)}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              className="shadow-none"
                              disabled={deletePlan.isPending}
                              onClick={() => handleDelete(plan.id)}
                            >
                              Hapus
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

