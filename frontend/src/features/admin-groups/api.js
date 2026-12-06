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

export async function fetchAdminPlansForGroup() {
  const res = await apiClient.get('/admin/plans');
  return unwrapCollection(res);
}

export async function fetchAdminGroups(params = {}) {
  const res = await apiClient.get('/admin/groups', { params });
  return unwrapCollection(res);
}

export async function createAdminGroup(payload) {
  const res = await apiClient.post('/admin/groups', payload);
  return unwrapObject(res);
}

export async function fetchAdminGroupDetail(groupId) {
  const res = await apiClient.get(`/admin/groups/${groupId}`);
  return unwrapObject(res);
}

export async function saveGroupSharedCredentials(groupId, payload) {
  const res = await apiClient.post(`/admin/groups/${groupId}/credentials`, payload);
  return unwrapObject(res);
}

export async function markGroupInviteSent(groupId, orderId, payload = {}) {
  const res = await apiClient.post(
    `/admin/groups/${groupId}/orders/${orderId}/invite-sent`,
    { status: 'SENT', ...payload }
  );
  return unwrapObject(res);
}

export async function activateAdminGroup(groupId) {
  const res = await apiClient.post(`/admin/groups/${groupId}/activate`);
  return unwrapObject(res);
}

export async function cancelAdminGroupEmergency(groupId, payload) {
  const res = await apiClient.post(`/admin/groups/${groupId}/cancel-emergency`, payload);
  return unwrapObject(res);
}
