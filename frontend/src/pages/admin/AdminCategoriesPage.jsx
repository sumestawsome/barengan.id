import React, { useState } from 'react';
import Button from '../../components/ui/Button';
import Card, { CardBody } from '../../components/ui/Card';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import StatusBadge from '../../components/ui/StatusBadge';
import { useAdminUIStore } from '../../store/useAdminUIStore';
import {
  useAdminCategories,
  useCreateAdminCategory,
  useUpdateAdminCategory,
} from '../../features/admin-master/hooks';

export default function AdminCategoriesPage() {
  const {
    isCategoryModalOpen,
    selectedCategory,
    openCategoryModal,
    closeCategoryModal,
  } = useAdminUIStore();

  const { data: categoryList = [], isLoading } = useAdminCategories();
  const createCategory = useCreateAdminCategory();
  const updateCategory = useUpdateAdminCategory();

  const [categoryName, setCategoryName] = useState('');

  const startCreateCategory = () => {
    setCategoryName('');
    openCategoryModal(null);
  };

  const startEditCategory = (item) => {
    setCategoryName(item.name || '');
    openCategoryModal(item);
  };

  const submitCategoryForm = async (event) => {
    event.preventDefault();
    const cleanedName = categoryName.trim();
    if (!cleanedName) return;

    const generatedSlug = cleanedName.toLowerCase().replace(/\s+/g, '-');
    const payload = {
      name: cleanedName,
      slug: generatedSlug,
      status: selectedCategory?.status || 'ACTIVE',
    };

    if (selectedCategory) {
      await updateCategory.mutateAsync({ id: selectedCategory.id, payload });
    } else {
      await createCategory.mutateAsync(payload);
    }

    closeCategoryModal();
  };

  const isSaving = createCategory.isPending || updateCategory.isPending;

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
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Memuat kategori...</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {categoryList.map((row) => (
                <div key={row.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-500">/{row.slug}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={row.status || 'ACTIVE'} />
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
          )}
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
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
