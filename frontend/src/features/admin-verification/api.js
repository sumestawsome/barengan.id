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
  if (
    payload &&
    typeof payload === 'object' &&
    payload.data &&
    typeof payload.data === 'object' &&
    !Array.isArray(payload.data)
  ) {
    return payload.data;
  }
  return payload || {};
}

export async function fetchOrderVerificationQueue(params = {}) {
  const res = await apiClient.get('/admin/verifications', { params });
  return unwrapCollection(res);
}

export async function approveOrderVerification(id, payload) {
  const res = await apiClient.post(`/admin/verifications/${id}/approve`, payload);
  return unwrapObject(res);
}

export async function rejectOrderVerification(id, payload) {
  const res = await apiClient.post(`/admin/verifications/${id}/reject`, payload);
  return unwrapObject(res);
}

export async function fetchTopupVerificationQueue(params = {}) {
  const res = await apiClient.get('/admin/topups', { params });
  return unwrapCollection(res);
}

export async function approveTopupVerification(id, payload = {}) {
  const res = await apiClient.post(`/admin/topups/${id}/verify`, {
    action: 'APPROVE',
    ...payload,
  });
  return unwrapObject(res);
}

export async function rejectTopupVerification(id, payload = {}) {
  const res = await apiClient.post(`/admin/topups/${id}/verify`, {
    action: 'REJECT',
    ...payload,
  });
  return unwrapObject(res);
}

export async function fetchPrivateProofImageBlobUrl(proofId, customEndpoint = '') {
  const endpoint = customEndpoint || `/admin/proofs/${proofId}/image`;
  const res = await apiClient.get(endpoint, { responseType: 'blob' });
  return URL.createObjectURL(res.data);
}
