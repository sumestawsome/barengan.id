import React, { useState } from 'react';
import Button from '../../components/ui/Button';
import Card, { CardBody } from '../../components/ui/Card';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import StatusBadge from '../../components/ui/StatusBadge';
import { useAdminUIStore } from '../../store/useAdminUIStore';

const SEED_CATEGORIES = [
  { id: 101, name: 'Streaming', slug: 'streaming', status: 'ACTIVE' },
  { id: 102, name: 'Productivity', slug: 'productivity', status: 'ACTIVE' },
];

export default function AdminCategoriesPage() {
  const {
    isCategoryModalOpen,
    selectedCategory,
    openCategoryModal,
    closeCategoryModal,
  } = useAdminUIStore();

  const [categoryList, setCategoryList] = useState(SEED_CATEGORIES);
  const [categoryName, setCategoryName] = useState('');

  const startCreateCategory = () => {
    setCategoryName('');
    openCategoryModal(null);
  };

  const startEditCategory = (item) => {
    setCategoryName(item.name);
    openCategoryModal(item);
  };

  const submitCategoryForm = (event) => {
    event.preventDefault();
    const cleanedName = categoryName.trim();
    if (!cleanedName) return;

    const generatedSlug = cleanedName.toLowerCase().replace(/\s+/g, '-');

    if (selectedCategory) {
      setCategoryList((current) =>
        current.map((row) =>
          row.id === selectedCategory.id
            ? { ...row, name: cleanedName, slug: generatedSlug }
            : row
        )
      );
    } else {
      setCategoryList((current) => [
        ...current,
        {
          id: Date.now(),
          name: cleanedName,
          slug: generatedSlug,
          status: 'ACTIVE',
        },
      ]);
    }

    closeCategoryModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kategori Produk</h1>
          <p className="text-sm text-slate-500">
            Kelola daftar kategori layanan patungan
          </p>
        </div>
        <Button type="button" onClick={startCreateCategory}>
          Tambah Kategori
        </Button>
      </div>

      <Card>
        <CardBody>
          <div className="divide-y divide-slate-200">
            {categoryList.map((row) => (
              <div key={row.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-slate-900">{row.name}</p>
                  <p className="text-xs text-slate-500">/{row.slug}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={row.status} />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => startEditCategory(row)}
                  >
                    Edit
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <Modal
        isOpen={isCategoryModalOpen}
        onClose={closeCategoryModal}
        title={selectedCategory ? 'Edit Kategori' : 'Tambah Kategori'}
      >
        <form onSubmit={submitCategoryForm} className="space-y-4">
          <FormField label="Nama Kategori">
            <Input
              value={categoryName}
              onChange={(event) => setCategoryName(event.target.value)}
              placeholder="Contoh: Streaming"
            />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={closeCategoryModal}
            >
              Batal
            </Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}