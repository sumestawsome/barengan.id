import apiClient from '@/lib/apiClient';

function unwrapCollection(response) {
  const payload = response?.data;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function unwrapObject(response) {
  const payload = response?.data;
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
      return payload.data;
    }
    return payload;
  }
  return {};
}

export async function fetchAdminGroups(params = {}) {
  const response = await apiClient.get('/admin/groups', { params });
  return unwrapCollection(response);
}

export async function fetchAdminGroupDetail(groupId) {
  const response = await apiClient.get(`/admin/groups/${groupId}`);
  return unwrapObject(response);
}

export async function createAdminGroup(payload) {
  const response = await apiClient.post('/admin/groups', payload);
  return unwrapObject(response);
}

export async function fetchAdminPlansForGroup() {
  const response = await apiClient.get('/admin/plans');
  return unwrapCollection(response);
}

export const fetchPlansForAdminGroup = fetchAdminPlansForGroup;

export async function saveGroupSharedCredentials(groupId, payload) {
  try {
    const response = await apiClient.post(
      `/admin/provisioning/${groupId}/credentials`,
      payload
    );
    return unwrapObject(response);
  } catch (error) {
    if (error?.response?.status === 404) {
      const fallbackResponse = await apiClient.post(
        `/admin/groups/${groupId}/credentials`,
        payload
      );
      return unwrapObject(fallbackResponse);
    }
    throw error;
  }
}

export async function markGroupInviteSent(orderId, payload = {}) {
  const response = await apiClient.patch(
    `/admin/provisioning/orders/${orderId}/invite`,
    payload
  );
  return unwrapObject(response);
}

export async function activateAdminGroup(groupId, payload = {}) {
  try {
    const response = await apiClient.post(
      `/admin/provisioning/${groupId}/activate`,
      payload
    );
    return unwrapObject(response);
  } catch (error) {
    if (error?.response?.status === 404) {
      const fallbackResponse = await apiClient.post(
        `/admin/groups/${groupId}/activate`,
        payload
      );
      return unwrapObject(fallbackResponse);
    }
    throw error;
  }
}

export async function cancelAdminGroupEmergency(groupId, payload) {
  const response = await apiClient.post(
    `/admin/groups/${groupId}/cancel`,
    payload
  );
  return unwrapObject(response);
}
