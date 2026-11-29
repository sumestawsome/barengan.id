import axios from 'axios';

const baseURL =
  import.meta.env?.VITE_API_BASE_URL ||
  import.meta.env?.VITE_API_URL ||
  '/api';

const http = axios.create({
  baseURL,
  withCredentials: true,
});

http.interceptors.request.use((config) => {
  const token =
    localStorage.getItem('token') || localStorage.getItem('access_token');
  if (token && !config.headers?.Authorization) {
    config.headers = {
      ...config.headers,
      Authorization: `Bearer ${token}`,
    };
  }
  return config;
});

function extractList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.data)) return data.data.data;
  return [];
}

function extractItem(data) {
  if (data?.data && !Array.isArray(data.data)) return data.data;
  return data;
}

function toProductFormData(payload = {}, methodOverride = null) {
  const fd = new FormData();
  if (methodOverride) {
    fd.append('_method', methodOverride);
  }

  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null || key === '_method') return;

    if (key === 'thumbnail' || key === 'thumbnailFile') {
      if (value instanceof File || value instanceof Blob) {
        fd.append('thumbnail', value);
      }
      return;
    }

    if (typeof value === 'boolean') {
      fd.append(key, value ? '1' : '0');
      return;
    }

    fd.append(key, String(value));
  });

  return fd;
}

// --- Dashboard Summary ---
export async function fetchDashboardSummary() {
  const res = await http.get('/admin/dashboard');
  return extractItem(res.data);
}

// --- Categories ---
export async function fetchAdminCategories(params = {}) {
  const res = await http.get('/admin/categories', { params });
  return extractList(res.data);
}

export async function createAdminCategory(payload) {
  const res = await http.post('/admin/categories', payload);
  return extractItem(res.data);
}

export async function updateAdminCategory(id, payload) {
  const res = await http.put(`/admin/categories/${id}`, payload);
  return extractItem(res.data);
}

export async function deleteAdminCategory(id) {
  const res = await http.delete(`/admin/categories/${id}`);
  return res.data;
}

// --- Products ---
export async function fetchAdminProducts(params = {}) {
  const res = await http.get('/admin/products', { params });
  return extractList(res.data);
}

export async function createAdminProduct(payload) {
  const hasFile =
    payload?.thumbnail instanceof File ||
    payload?.thumbnail instanceof Blob ||
    payload?.thumbnailFile instanceof File ||
    payload?.thumbnailFile instanceof Blob;

  const body = hasFile ? toProductFormData(payload) : payload;
  const config = hasFile
    ? { headers: { 'Content-Type': 'multipart/form-data' } }
    : undefined;

  const res = await http.post('/admin/products', body, config);
  return extractItem(res.data);
}

export async function updateAdminProduct(id, payload) {
  const hasFile =
    payload?.thumbnail instanceof File ||
    payload?.thumbnail instanceof Blob ||
    payload?.thumbnailFile instanceof File ||
    payload?.thumbnailFile instanceof Blob;

  if (hasFile) {
    const fd = toProductFormData(payload, 'PUT');
    const res = await http.post(`/admin/products/${id}`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return extractItem(res.data);
  }

  const res = await http.put(`/admin/products/${id}`, payload);
  return extractItem(res.data);
}

export async function publishAdminProduct(id) {
  const res = await http.patch(`/admin/products/${id}/publish`);
  return extractItem(res.data);
}

export async function deleteAdminProduct(id) {
  const res = await http.delete(`/admin/products/${id}`);
  return res.data;
}

// --- Plans (Paket Langganan) ---
export async function fetchAdminPlans(params = {}) {
  const res = await http.get('/admin/plans', { params });
  return extractList(res.data);
}

export async function createAdminPlan(payload) {
  const res = await http.post('/admin/plans', payload);
  return extractItem(res.data);
}

export async function updateAdminPlan(id, payload) {
  const res = await http.put(`/admin/plans/${id}`, payload);
  return extractItem(res.data);
}

export async function deleteAdminPlan(id) {
  const res = await http.delete(`/admin/plans/${id}`);
  return res.data;
}

// --- FAQs ---
export async function fetchAdminFaqs(params = {}) {
  const res = await http.get('/admin/faqs', { params });
  return extractList(res.data);
}

export async function createAdminFaq(payload) {
  const res = await http.post('/admin/faqs', payload);
  return extractItem(res.data);
}

export async function updateAdminFaq(id, payload) {
  const res = await http.put(`/admin/faqs/${id}`, payload);
  return extractItem(res.data);
}

export async function deleteAdminFaq(id) {
  const res = await http.delete(`/admin/faqs/${id}`);
  return res.data;
}

export const adminMasterApi = {
  fetchDashboardSummary,
  fetchAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
  fetchAdminProducts,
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
};

export default adminMasterApi;
