import apiClient from '@/lib/apiClient';

export async function fetchProductBySlug(slug) {
  if (!slug) {
    throw new Error('Slug produk tidak ditemukan.');
  }

  const response = await apiClient.get(`/public/products/${encodeURIComponent(slug)}`);
  return response?.data?.data ?? response?.data;
}

export async function requestNewGroup({
  planId,
  paymentMethod = 'WALLET',
  termsAccepted = true,
  inviteEmail,
}) {
  const payload = {
    plan_id: planId,
    payment_method: paymentMethod,
    terms_accepted: termsAccepted,
  };

  if (inviteEmail) {
    payload.invite_email = inviteEmail;
  }

  const response = await apiClient.post('/groups/request', payload);
  return response?.data?.data ?? response?.data;
}