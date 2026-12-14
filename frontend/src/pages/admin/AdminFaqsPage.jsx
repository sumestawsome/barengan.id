import { useMemo, useState } from 'react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card, { CardBody } from '@/components/ui/Card';
import FormField from '@/components/ui/FormField';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Textarea from '@/components/ui/Textarea';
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

  const productOptions = useMemo(() => {
    return products.map((product) => ({
      value: String(product.id),
      label: product.name || product.title || `Produk #${product.id}`,
    }));
  }, [products]);

  const formScopeOptions = useMemo(() => {
    return [
      { value: '', label: 'FAQ Umum Platform' },
      ...productOptions.map((item) => ({
        value: item.value,
        label: `Produk: ${item.label}`,
      })),
    ];
  }, [productOptions]);

  const filterScopeOptions = useMemo(() => {
    return [
      { value: 'ALL', label: 'Semua Cakupan FAQ' },
      { value: 'GENERAL', label: 'FAQ Umum Platform' },
      { value: 'PRODUCT_ONLY', label: 'FAQ Khusus Produk' },
      ...productOptions.map((item) => ({
        value: item.value,
        label: `Produk: ${item.label}`,
      })),
    ];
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
    });
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'sort_order' ? Number(value) : value,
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
    };

    if (editingId) {
      await updateFaq.mutateAsync({ id: editingId, payload });
    } else {
      await createFaq.mutateAsync(payload);
    }
    resetForm();
  }

  async function handleDelete(faqId) {
    await deleteFaq.mutateAsync(faqId);
    if (editingId === faqId) {
      resetForm();
    }
  }

  const isSubmitting = createFaq.isPending || updateFaq.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Manajemen FAQ Resmi
          </h1>
          <p className="text-sm text-slate-500">
            Kelola pertanyaan dan jawaban resmi untuk FAQ umum platform maupun produk spesifik.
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
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <FormField label="Pertanyaan FAQ">
                  <Input
                    type="text"
                    name="question"
                    value={form.question}
                    onChange={handleChange}
                    placeholder="Contoh: Bagaimana cara bergabung ke grup patungan?"
                  />
                </FormField>
              </div>

              <FormField label="Cakupan / Produk (Opsional)">
                <Select
                  name="product_id"
                  value={form.product_id}
                  onChange={handleChange}
                  options={formScopeOptions}
                />
              </FormField>
            </div>

            <FormField label="Jawaban Resmi">
              <Textarea
                name="answer"
                rows={3}
                value={form.answer}
                onChange={handleChange}
                placeholder="Tuliskan jawaban lengkap dan jelas untuk pengguna..."
              />
            </FormField>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="w-32">
                <FormField label="Urutan">
                  <Input
                    type="number"
                    name="sort_order"
                    min={0}
                    value={form.sort_order}
                    onChange={handleChange}
                  />
                </FormField>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="shadow-none"
              >
                {isSubmitting
                  ? 'Menyimpan...'
                  : editingId
                    ? 'Simpan Perubahan'
                    : 'Tambah FAQ'}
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
                placeholder="Cari pertanyaan, jawaban, atau produk..."
              />
            </div>

            <div className="w-full sm:max-w-xs">
              <Select
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value)}
                options={filterScopeOptions}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Cakupan</th>
                  <th className="px-3 py-2.5">Pertanyaan & Jawaban</th>
                  <th className="px-3 py-2.5">Urutan</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoadingFaqs ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                      Memuat data FAQ...
                    </td>
                  </tr>
                ) : filteredFaqs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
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

                    return (
                      <tr key={faq.id} className="align-top hover:bg-slate-50/80">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <Badge variant={hasProduct ? 'info' : 'default'}>
                            {scopeLabel}
                          </Badge>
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
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              className="shadow-none"
                              onClick={() => handleEdit(faq)}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              className="shadow-none"
                              disabled={deleteFaq.isPending}
                              onClick={() => handleDelete(faq.id)}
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
