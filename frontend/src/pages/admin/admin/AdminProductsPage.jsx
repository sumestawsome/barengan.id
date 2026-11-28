import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

const INITIAL_PRODUCTS = [
  {
    id: 1,
    name: 'Netflix UHD Sharing Plan',
    slug: 'netflix-uhd-sharing-plan',
    categoryName: 'Streaming & Hiburan',
    status: 'PUBLISHED',
    updatedAt: '28 Nov 2026',
  },
  {
    id: 2,
    name: 'Canva Pro Team Seat',
    slug: 'canva-pro-team-seat',
    categoryName: 'Produktivitas & AI',
    status: 'PUBLISHED',
    updatedAt: '27 Nov 2026',
  },
  {
    id: 3,
    name: 'Notion Plus Workspace',
    slug: 'notion-plus-workspace',
    categoryName: 'Produktivitas & AI',
    status: 'DRAFT',
    updatedAt: '28 Nov 2026',
  },
];

const StatusBadge = ({ status }) => {
  const isPublished = status === 'PUBLISHED';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        isPublished
          ? 'bg-emerald-100 text-emerald-800'
          : 'bg-amber-100 text-amber-800'
      }`}
    >
      {isPublished ? 'PUBLISHED' : 'DRAFT'}
    </span>
  );
};

export default function AdminProductsPage() {
  const [products] = useState(INITIAL_PRODUCTS);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.categoryName)));
    return unique;
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesStatus =
        statusFilter === 'ALL' || product.status === statusFilter;
      const matchesCategory =
        categoryFilter === 'ALL' || product.categoryName === categoryFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.slug.toLowerCase().includes(q);

      return matchesStatus && matchesCategory && matchesSearch;
    });
  }, [products, statusFilter, categoryFilter, searchQuery]);

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daftar Produk</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola produk patungan, status publikasi DRAFT/PUBLISHED, dan form produk.
          </p>
        </div>
        <Link
          to="/admin/produk/baru"
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          + Tambah Produk
        </Link>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'ALL', label: 'Semua' },
            { key: 'PUBLISHED', label: 'PUBLISHED' },
            { key: 'DRAFT', label: 'DRAFT' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-slate-500 focus:outline-none"
          >
            <option value="ALL">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau slug produk..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Terakhir Diperbarui</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada produk yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{product.name}</div>
                      <div className="font-mono text-xs text-slate-500">
                        {product.slug}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{product.categoryName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={product.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">{product.updatedAt}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/admin/produk/${product.id}/edit`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}