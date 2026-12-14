import apiClient from '@/lib/apiClient';

function unwrapCollection(res) {
  const payload = res?.data;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  return [];
}

function unwrapObject(res) {
  const payload = res?.data;
  if (payload && typeof payload === 'object' && payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    return payload.data;
  }
  return payload || {};
}

function toProductFormData(payload = {}, extraFields = {}) {
  const formData = new FormData();
  const merged = { ...payload, ...extraFields };

  Object.entries(merged).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (value instanceof File || value instanceof Blob) {
      formData.append(key, value);
    } else if (typeof value === 'boolean') {
      formData.append(key, value ? '1' : '0');
    } else {
      formData.append(key, String(value));
    }
  });

  return formData;
}

function hasFilePayload(payload = {}) {
  return Object.values(payload).some(
    (val) => val instanceof File || val instanceof Blob
  );
}

// --- Dashboard Summary ---
export async function fetchDashboardSummary() {
  const res = await apiClient.get('/admin/dashboard');
  return unwrapObject(res);
}

// --- Categories ---
export async function fetchAdminCategories(params = {}) {
  const res = await apiClient.get('/admin/categories', { params });
  return unwrapCollection(res);
}

export async function createAdminCategory(payload) {
  const res = await apiClient.post('/admin/categories', payload);
  return unwrapObject(res);
}

export async function updateAdminCategory(id, payload) {
  const res = await apiClient.put(`/admin/categories/${id}`, payload);
  return unwrapObject(res);
}

export async function deleteAdminCategory(id) {
  const res = await apiClient.delete(`/admin/categories/${id}`);
  return unwrapObject(res);
}

// --- Products ---
export async function fetchAdminProducts(params = {}) {
  const res = await apiClient.get('/admin/products', { params });
  return unwrapCollection(res);
}

export async function fetchAdminProductById(id) {
  const res = await apiClient.get(`/admin/products/${id}`);
  return unwrapObject(res);
}

export async function createAdminProduct(payload) {
  const body = hasFilePayload(payload) ? toProductFormData(payload) : payload;
  const res = await apiClient.post('/admin/products', body);
  return unwrapObject(res);
}

export async function updateAdminProduct(id, payload) {
  if (hasFilePayload(payload)) {
    const formData = toProductFormData(payload, { _method: 'PUT' });
    const res = await apiClient.post(`/admin/products/${id}`, formData);
    return unwrapObject(res);
  }
  const res = await apiClient.put(`/admin/products/${id}`, payload);
  return unwrapObject(res);
}

export async function publishAdminProduct(id) {
  const res = await apiClient.put(`/admin/products/${id}`, {
    publish_status: 'PUBLISHED',
  });
  return unwrapObject(res);
}

export async function deleteAdminProduct(id) {
  const res = await apiClient.delete(`/admin/products/${id}`);
  return unwrapObject(res);
}

// --- Plans ---
export async function fetchAdminPlans(params = {}) {
  const res = await apiClient.get('/admin/plans', { params });
  return unwrapCollection(res);
}

export async function createAdminPlan(payload) {
  const res = await apiClient.post('/admin/plans', payload);
  return unwrapObject(res);
}

export async function updateAdminPlan(id, payload) {
  const res = await apiClient.put(`/admin/plans/${id}`, payload);
  return unwrapObject(res);
}

export async function deleteAdminPlan(id) {
  const res = await apiClient.delete(`/admin/plans/${id}`);
  return unwrapObject(res);
}

// --- FAQs ---
export async function fetchAdminFaqs(params = {}) {
  const res = await apiClient.get('/admin/faqs', { params });
  return unwrapCollection(res);
}

export async function createAdminFaq(payload) {
  const res = await apiClient.post('/admin/faqs', payload);
  return unwrapObject(res);
}

export async function updateAdminFaq(id, payload) {
  const res = await apiClient.put(`/admin/faqs/${id}`, payload);
  return unwrapObject(res);
}

export async function deleteAdminFaq(id) {
  const res = await apiClient.delete(`/admin/faqs/${id}`);
  return unwrapObject(res);
}
