import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AiProductGeneratorPanel from '../../components/ai/AiProductGeneratorPanel';
import Button from '../../components/ui/Button';
import Card, { CardBody } from '../../components/ui/Card';
import FileUpload from '../../components/ui/FileUpload';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';

const PRODUCT_CATEGORY_CHOICES = [
  { value: '', label: 'Pilih Kategori' },
  { value: '1', label: 'Streaming' },
  { value: '2', label: 'Productivity' },
];

export default function AdminProductFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [productForm, setProductForm] = useState({
    category_id: '',
    name: '',
    slug: '',
    short_description: '',
    description: '',
    usage_guide: '',
    meta_title: '',
    meta_description: '',
    thumbnail: null,
  });

  // Hanya mengisi field produk; tidak menyentuh price, capacity, maupun access_type
  const handleApplyDraft = (draftPayload) => {
    if (!draftPayload) return;

    setProductForm((prev) => ({
      ...prev,
      category_id: draftPayload.category_id ?? prev.category_id,
      name: draftPayload.name ?? prev.name,
      slug: draftPayload.slug ?? prev.slug,
      short_description:
        draftPayload.short_description ?? prev.short_description,
      description: draftPayload.description ?? prev.description,
      usage_guide: draftPayload.usage_guide ?? prev.usage_guide,
      meta_title: draftPayload.meta_title ?? prev.meta_title,
      meta_description: draftPayload.meta_description ?? prev.meta_description,
    }));
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    navigate('/admin/products');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isEditing ? `Edit Produk #${id}` : 'Tambah Produk Baru'}
        </h1>
        <p className="text-sm text-slate-500">
          Atur data utama produk, panduan penggunaan, thumbnail, dan metadata SEO
        </p>
      </div>

      <AiProductGeneratorPanel onApplyDraft={handleApplyDraft} />

      <Card>
        <CardBody>
          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Kategori">
                <Select
                  value={productForm.category_id}
                  onChange={(event) =>
                    setProductForm({
                      ...productForm,
                      category_id: event.target.value,
                    })
                  }
                  options={PRODUCT_CATEGORY_CHOICES}
                />
              </FormField>

              <FormField label="Nama Produk">
                <Input
                  value={productForm.name}
                  onChange={(event) =>
                    setProductForm({ ...productForm, name: event.target.value })
                  }
                  placeholder="Masukkan nama produk"
                />
              </FormField>
            </div>

            <FormField label="Slug">
              <Input
                value={productForm.slug}
                onChange={(event) =>
                  setProductForm({ ...productForm, slug: event.target.value })
                }
                placeholder="contoh-slug-produk"
              />
            </FormField>

            <FormField label="Deskripsi Singkat">
              <Input
                value={productForm.short_description}
                onChange={(event) =>
                  setProductForm({
                    ...productForm,
                    short_description: event.target.value,
                  })
                }
                placeholder="Ringkasan singkat produk"
              />
            </FormField>

            <FormField label="Deskripsi Lengkap">
              <Textarea
                value={productForm.description}
                onChange={(event) =>
                  setProductForm({
                    ...productForm,
                    description: event.target.value,
                  })
                }
                placeholder="Penjelasan lengkap produk"
              />
            </FormField>

            <FormField label="Panduan Penggunaan">
              <Textarea
                value={productForm.usage_guide}
                onChange={(event) =>
                  setProductForm({
                    ...productForm,
                    usage_guide: event.target.value,
                  })
                }
                placeholder="Langkah-langkah penggunaan produk"
              />
            </FormField>

            <FormField label="Thumbnail Produk">
              <FileUpload
                accept="image/*"
                file={productForm.thumbnail}
                onChange={(file) =>
                  setProductForm({ ...productForm, thumbnail: file })
                }
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Meta Title">
                <Input
                  value={productForm.meta_title}
                  onChange={(event) =>
                    setProductForm({
                      ...productForm,
                      meta_title: event.target.value,
                    })
                  }
                  placeholder="Judul SEO"
                />
              </FormField>

              <FormField label="Meta Description">
                <Input
                  value={productForm.meta_description}
                  onChange={(event) =>
                    setProductForm({
                      ...productForm,
                      meta_description: event.target.value,
                    })
                  }
                  placeholder="Deskripsi SEO"
                />
              </FormField>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate('/admin/products')}
              >
                Batal
              </Button>
              <Button type="submit">Simpan Produk</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
