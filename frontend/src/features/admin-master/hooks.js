import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  fetchDashboardSummary,
  fetchAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
  fetchAdminProducts,
  fetchAdminProductById,
  createAdminProduct,
  updateAdminProduct,
  publishAdminProduct,
  deleteAdminProduct,
  fetchAdminPlans,
  createAdminPlan,
  updateAdminPlan,
  deleteAdminPlan,
  fetchAdminFaqs,
  createAdminFaq,
  updateAdminFaq,
  deleteAdminFaq,
} from './api';

export const adminMasterKeys = {
  all: ['admin-master'],
  dashboard: () => [...adminMasterKeys.all, 'dashboard'],
  categories: (params = {}) => [...adminMasterKeys.all, 'categories', params],
  products: (params = {}) => [...adminMasterKeys.all, 'products', params],
  productDetail: (id) => [...adminMasterKeys.all, 'product', String(id)],
  plans: (params = {}) => [...adminMasterKeys.all, 'plans', params],
  faqs: (params = {}) => [...adminMasterKeys.all, 'faqs', params],
};

function invalidatePublicCatalogQueries(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['product'] });
  queryClient.invalidateQueries({ queryKey: ['public-products'] });
  queryClient.invalidateQueries({ queryKey: ['public-categories'] });
  queryClient.invalidateQueries({ queryKey: ['public-faqs'] });
  queryClient.invalidateQueries({ queryKey: ['catalog'] });
}

function notifyToast(type, message) {
  if (type === 'error') {
    toast.error(message);
  } else {
    toast.success(message);
  }
}

function getErrorMessage(err, fallback = 'Terjadi kesalahan saat memproses data.') {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
}

// --- Dashboard Summary ---
export function useAdminDashboardSummary(options = {}) {
  return useQuery({
    queryKey: adminMasterKeys.dashboard(),
    queryFn: fetchDashboardSummary,
    ...options,
  });
}

// --- Categories ---
export function useAdminCategories(params = {}, options = {}) {
  return useQuery({
    queryKey: adminMasterKeys.categories(params),
    queryFn: () => fetchAdminCategories(params),
    ...options,
  });
}

export function useCreateAdminCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdminCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'categories'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Kategori berhasil ditambahkan.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal menambahkan kategori.'));
    },
  });
}

export function useUpdateAdminCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => updateAdminCategory(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'categories'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Kategori berhasil diperbarui.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal memperbarui kategori.'));
    },
  });
}

export function useDeleteAdminCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAdminCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'categories'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Kategori berhasil dihapus.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal menghapus kategori.'));
    },
  });
}

// --- Products ---
export function useAdminProducts(params = {}, options = {}) {
  return useQuery({
    queryKey: adminMasterKeys.products(params),
    queryFn: () => fetchAdminProducts(params),
    ...options,
  });
}

export function useAdminProductDetail(id, options = {}) {
  return useQuery({
    queryKey: adminMasterKeys.productDetail(id),
    queryFn: () => fetchAdminProductById(id),
    enabled: Boolean(id),
    ...options,
  });
}

export function useCreateAdminProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdminProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'products'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Produk berhasil ditambahkan.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal menambahkan produk.'));
    },
  });
}

export function useUpdateAdminProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => updateAdminProduct(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'products'] });
      if (variables?.id) {
        queryClient.invalidateQueries({ queryKey: adminMasterKeys.productDetail(variables.id) });
      }
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Produk berhasil diperbarui.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal memperbarui produk.'));
    },
  });
}

export function usePublishAdminProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: publishAdminProduct,
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'products'] });
      if (id) {
        queryClient.invalidateQueries({ queryKey: adminMasterKeys.productDetail(id) });
      }
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Produk berhasil dipublikasikan.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal mempublikasikan produk.'));
    },
  });
}

export function useDeleteAdminProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAdminProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'products'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Produk berhasil dihapus.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal menghapus produk.'));
    },
  });
}

// --- Plans ---
export function useAdminPlans(params = {}, options = {}) {
  return useQuery({
    queryKey: adminMasterKeys.plans(params),
    queryFn: () => fetchAdminPlans(params),
    ...options,
  });
}

export function useCreateAdminPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdminPlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'plans'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Paket langganan berhasil ditambahkan.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal menambahkan paket langganan.'));
    },
  });
}

export function useUpdateAdminPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => updateAdminPlan(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'plans'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Paket langganan berhasil diperbarui.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal memperbarui paket langganan.'));
    },
  });
}

export function useDeleteAdminPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAdminPlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'plans'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'Paket langganan berhasil dihapus.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal menghapus paket langganan.'));
    },
  });
}

// --- FAQs ---
export function useAdminFaqs(params = {}, options = {}) {
  return useQuery({
    queryKey: adminMasterKeys.faqs(params),
    queryFn: () => fetchAdminFaqs(params),
    ...options,
  });
}

export function useCreateAdminFaq() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdminFaq,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'faqs'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'FAQ berhasil ditambahkan.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal menambahkan FAQ.'));
    },
  });
}

export function useUpdateAdminFaq() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => updateAdminFaq(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'faqs'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'FAQ berhasil diperbarui.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal memperbarui FAQ.'));
    },
  });
}

export function useDeleteAdminFaq() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAdminFaq,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminMasterKeys.all, 'faqs'] });
      queryClient.invalidateQueries({ queryKey: adminMasterKeys.dashboard() });
      invalidatePublicCatalogQueries(queryClient);
      notifyToast('success', 'FAQ berhasil dihapus.');
    },
    onError: (err) => {
      notifyToast('error', getErrorMessage(err, 'Gagal menghapus FAQ.'));
    },
  });
}
