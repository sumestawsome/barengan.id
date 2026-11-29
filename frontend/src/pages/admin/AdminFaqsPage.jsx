import { useMemo, useState } from 'react';
import {
  useAdminFaqs,
  useAdminProducts,
  useCreateAdminFaq,
  useUpdateAdminFaq,
  useDeleteAdminFaq,
} from '@/features/admin-master/hooks';

const EMPTY_FORM = {
  product_id: '',
  question: '',
  answer: '',
  sort_order: 0,
  is_active: true,
};

export default function AdminFaqsPage() {
  const { data: faqs = [], isLoading: isLoadingFaqs } = useAdminFaqs();
  const { data: products = [] } = useAdminProducts();

  const createFaq = useCreateAdminFaq();
  const updateFaq = useUpdateAdminFaq();
  const deleteFaq = useDeleteAdminFaq();

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [scopeFilter, setScopeFilter] = useState('ALL');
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

  const filteredFaqs = useMemo(() => {
    return faqs.filter((faq) => {
      const rawProductId = faq.product_id ?? faq.product?.id ?? null;
      const hasProduct = rawProductId !== null && rawProductId !== '';

      const matchesScope =
        scopeFilter === 'ALL' ||
        (scopeFilter === 'GENERAL' && !hasProduct) ||
        (scopeFilter === 'PRODUCT_ONLY' && hasProduct) ||
        String(rawProductId) === String(scopeFilter);

      const q = searchQuery.trim().toLowerCase();
      const question = String(faq.question || '').toLowerCase();
      const answer = String(faq.answer || '').toLowerCase();
      const prodLabel = hasProduct
        ? String(faq.product?.name || productMap[String(rawProductId)] || '').toLowerCase()
        : 'umum platform';

      const matchesSearch =
        !q || question.includes(q) || answer.includes(q) || prodLabel.includes(q);

      return matchesScope && matchesSearch;
    });
  }, [faqs, scopeFilter, searchQuery, productMap]);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function handleEdit(faq) {
    const rawProductId = faq.product_id ?? faq.product?.id ?? '';
    setEditingId(faq.id);
    setForm({
      product_id: rawProductId ? String(rawProductId) : '',
      question: faq.question ?? '',
      answer: faq.answer ?? '',
      sort_order: Number(faq.sort_order ?? 0),
      is_active: Boolean(faq.is_active ?? true),
    });
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        type === 'checkbox'
          ? checked
          : name === 'sort_order'
            ? Number(value)
            : value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.question.trim() || !form.answer.trim()) return;

    const payload = {
      product_id: form.product_id ? Number(form.product_id) : null,
      question: form.question.trim(),
      answer: form.answer.trim(),
      sort_order: Number(form.sort_order),
      is_active: Boolean(form.is_active),
    };

    if (editingId) {
      await updateFaq.mutateAsync({ id: editingId, payload });
    } else {
      await createFaq.mutateAsync(payload);
    }
    resetForm();
  }

  async function handleToggleActive(faq) {
    const rawProductId = faq.product_id ?? faq.product?.id ?? null;
    await updateFaq.mutateAsync({
      id: faq.id,
      payload: {
        product_id: rawProductId ? Number(rawProductId) : null,
        question: faq.question,
        answer: faq.answer,
        sort_order: Number(faq.sort_order ?? 0),
        is_active: !Boolean(faq.is_active),
      },
    });
  }

  async function handleDelete(faqId) {
    await deleteFaq.mutateAsync(faqId);
    if (editingId === faqId) {
      resetForm();
    }
  }

  const isSubmitting = createFaq.isPending || updateFaq.isPending;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Manajemen FAQ Resmi
          </h1>
          <p className="text-sm text-slate-500">
            Kelola pertanyaan dan jawaban resmi untuk FAQ umum platform maupun produk spesifik.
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
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Pertanyaan FAQ *
            </label>
            <input
              type="text"
              name="question"
              value={form.question}
              onChange={handleChange}
              placeholder="Contoh: Bagaimana cara bergabung ke grup patungan?"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Cakupan / Produk (Opsional)
            </label>
            <select
              name="product_id"
              value={form.product_id}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
            >
              <option value="">FAQ Umum Platform</option>
              {products.map((product) => (
                <option key={product.id} value={String(product.id)}>
                  Produk: {product.name || product.title || `Produk #${product.id}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Jawaban Resmi *
          </label>
          <textarea
            name="answer"
            rows={3}
            value={form.answer}
            onChange={handleChange}
            placeholder="Tuliskan jawaban lengkap dan jelas untuk pengguna..."
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label
                htmlFor="faq-sort-order"
                className="text-xs font-medium text-slate-700"
              >
                Urutan
              </label>
              <input
                id="faq-sort-order"
                type="number"
                name="sort_order"
                min={0}
                value={form.sort_order}
                onChange={handleChange}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#023E8A] focus:outline-none"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                name="is_active"
                checked={Boolean(form.is_active)}
                onChange={handleChange}
                className="h-4 w-4 rounded border-slate-300 text-[#023E8A] focus:ring-[#023E8A]"
              />
              Aktif (is_active)
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-[#023E8A] px-4 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-50"
          >
            {isSubmitting
              ? 'Menyimpan...'
              : editingId
                ? 'Simpan Perubahan'
                : 'Tambah FAQ'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari pertanyaan, jawaban, atau produk..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 sm:max-w-xs focus:border-[#023E8A] focus:outline-none"
          />

          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 sm:max-w-xs focus:border-[#023E8A] focus:outline-none"
          >
            <option value="ALL">Semua Cakupan FAQ</option>
            <option value="GENERAL">FAQ Umum Platform</option>
            <option value="PRODUCT_ONLY">FAQ Khusus Produk</option>
            {products.map((product) => (
              <option key={product.id} value={String(product.id)}>
                Produk: {product.name || product.title || `Produk #${product.id}`}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Cakupan</th>
                <th className="px-3 py-2.5">Pertanyaan & Jawaban</th>
                <th className="px-3 py-2.5">Urutan</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoadingFaqs ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                    Memuat data FAQ...
                  </td>
                </tr>
              ) : filteredFaqs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                    Belum ada FAQ yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredFaqs.map((faq) => {
                  const rawProductId = faq.product_id ?? faq.product?.id ?? null;
                  const hasProduct = rawProductId !== null && rawProductId !== '';
                  const scopeLabel = hasProduct
                    ? faq.product?.name ||
                      productMap[String(rawProductId)] ||
                      `Produk #${rawProductId}`
                    : 'Umum Platform';
                  const active = Boolean(faq.is_active);

                  return (
                    <tr key={faq.id} className="align-top hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            hasProduct
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {scopeLabel}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-slate-900">{faq.question}</p>
                        <p className="mt-1 whitespace-pre-line text-xs text-slate-600">
                          {faq.answer}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {faq.sort_order ?? 0}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(faq)}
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
                          onClick={() => handleEdit(faq)}
                          className="mr-2 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(faq.id)}
                          disabled={deleteFaq.isPending}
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
