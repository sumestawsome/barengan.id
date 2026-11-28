import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AiProductGeneratorPanel from '../../components/ai/AiProductGeneratorPanel';

const CATEGORY_OPTIONS = [
  { id: 1, name: 'Streaming & Hiburan' },
  { id: 2, name: 'Produktivitas & AI' },
  { id: 3, name: 'Cloud & Penyimpanan' },
];

const toSlug = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

export default function AdminProductFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = Boolean(id);

  const [form, setForm] = useState({
    name: isEditMode ? `Produk Contoh #${id}` : '',
    category_id: isEditMode ? '2' : '',
    slug: isEditMode ? `produk-contoh-${id}` : '',
    short_description: '',
    description: '',
    usage_guide: '',
    meta_title: '',
    meta_description: '',
    status: 'DRAFT',
    thumbnail: null,
  });

  const [thumbnailPreview, setThumbnailPreview] = useState('');
  const [slugManual, setSlugManual] = useState(isEditMode);
  const [savedNotice, setSavedNotice] = useState('');

  const handleNameChange = (e) => {
    const nextName = e.target.value;
    setForm((prev) => ({
      ...prev,
      name: nextName,
      slug: slugManual ? prev.slug : toSlug(nextName),
    }));
  };

  const handleSlugChange = (e) => {
    setSlugManual(true);
    setForm((prev) => ({
      ...prev,
      slug: toSlug(e.target.value),
    }));
  };

  const handleFieldChange = (field) => (e) => {
    setForm((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
  };

  const handleThumbnailChange = (e) => {
    const file = e.target.files?.[0] || null;
    setForm((prev) => ({
      ...prev,
      thumbnail: file,
    }));

    if (file) {
      const objectUrl = URL.createObjectURL(file);
      setThumbnailPreview(objectUrl);
    } else {
      setThumbnailPreview('');
    }
  };

  const handleApplyDraft = (draft) => {
    if (!draft) return;

    setForm((prev) => ({
      ...prev,
      name: draft.name ?? prev.name,
      slug: draft.slug ?? prev.slug,
      short_description: draft.short_description ?? prev.short_description,
      description: draft.description ?? prev.description,
      usage_guide: draft.usage_guide ?? prev.usage_guide,
      meta_title: draft.meta_title ?? prev.meta_title,
      meta_description: draft.meta_description ?? prev.meta_description,
    }));

    if (draft.slug) {
      setSlugManual(true);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSavedNotice(
      isEditMode
        ? 'Perubahan draft form produk berhasil dicatat secara lokal untuk FE2-01.'
        : 'Draft form produk baru berhasil dicatat secara lokal untuk FE2-01.'
    );
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isEditMode ? `Edit Produk #${id}` : 'Tambah Produk Baru'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Lengkapi informasi konten produk, thumbnail, dan slot AI Product Generator.
          </p>
        </div>
        <Link
          to="/admin/produk"
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Kembali ke Daftar Produk
        </Link>
      </div>

      {savedNotice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{savedNotice}</span>
            <button
              type="button"
              onClick={() => navigate('/admin/produk')}
              className="font-semibold underline hover:text-emerald-700"
            >
              Lihat Daftar Produk
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Nama Produk
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={handleNameChange}
                placeholder="Contoh: Spotify Duo Sharing"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Kategori
              </label>
              <select
                required
                value={form.category_id}
                onChange={handleFieldChange('category_id')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              >
                <option value="">Pilih kategori...</option>
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Slug</label>
              <input
                type="text"
                required
                value={form.slug}
                onChange={handleSlugChange}
                placeholder="spotify-duo-sharing"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Status Publikasi
              </label>
              <select
                value={form.status}
                onChange={handleFieldChange('status')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Ringkasan Singkat (`short_description`)
            </label>
            <textarea
              rows={2}
              value={form.short_description}
              onChange={handleFieldChange('short_description')}
              placeholder="Ringkasan singkat keunggulan dan skema patungan produk..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Deskripsi Lengkap (`description`)
            </label>
            <textarea
              rows={4}
              value={form.description}
              onChange={handleFieldChange('description')}
              placeholder="Detail lengkap fitur, aturan penggunaan, dan ketentuan grup..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Panduan Penggunaan (`usage_guide`)
            </label>
            <textarea
              rows={3}
              value={form.usage_guide}
              onChange={handleFieldChange('usage_guide')}
              placeholder="Langkah-langkah aktivasi dan penggunaan akses setelah grup aktif..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Meta Title (`meta_title`)
              </label>
              <input
                type="text"
                value={form.meta_title}
                onChange={handleFieldChange('meta_title')}
                placeholder="Judul SEO produk"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Meta Description (`meta_description`)
              </label>
              <input
                type="text"
                value={form.meta_description}
                onChange={handleFieldChange('meta_description')}
                placeholder="Deskripsi meta SEO produk"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Thumbnail Produk
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleThumbnailChange}
              className="mt-1 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
            />
            {thumbnailPreview && (
              <div className="mt-3">
                <img
                  src={thumbnailPreview}
                  alt="Preview thumbnail produk"
                  className="h-32 w-48 rounded-lg border border-slate-200 object-cover"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Link
              to="/admin/produk"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </Link>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Simpan Produk
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              AI Product Generator
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Slot panel AI untuk mengisi draft teks produk. Harga, kapasitas, dan
              tipe akses diatur pada menu Paket.
            </p>
            <div className="mt-4">
              <AiProductGeneratorPanel onApplyDraft={handleApplyDraft} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}