import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  fetchOrderVerificationQueue,
  approveOrderVerification,
  rejectOrderVerification,
  fetchTopupVerificationQueue,
  approveTopupVerification,
  rejectTopupVerification,
} from './api';

export const adminVerificationKeys = {
  all: ['admin-verification'],
  orders: (params = {}) => [...adminVerificationKeys.all, 'orders', params],
  topups: (params = {}) => [...adminVerificationKeys.all, 'topups', params],
};

function getErrorMessage(err, fallback = 'Gagal memproses verifikasi.') {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
}

export function useOrderVerificationQueue(params = {}, options = {}) {
  return useQuery({
    queryKey: adminVerificationKeys.orders(params),
    queryFn: () => fetchOrderVerificationQueue(params),
    ...options,
  });
}

export function useApproveOrderVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => approveOrderVerification(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminVerificationKeys.all, 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-master', 'dashboard'] });
      toast.success('Bukti pembayaran order berhasil di-approve.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal menyetujui bukti pembayaran order.'));
    },
  });
}

export function useRejectOrderVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => rejectOrderVerification(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminVerificationKeys.all, 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-master', 'dashboard'] });
      toast.success('Bukti pembayaran order berhasil di-reject.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal menolak bukti pembayaran order.'));
    },
  });
}

export function useTopupVerificationQueue(params = {}, options = {}) {
  return useQuery({
    queryKey: adminVerificationKeys.topups(params),
    queryFn: () => fetchTopupVerificationQueue(params),
    ...options,
  });
}

export function useApproveTopupVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => approveTopupVerification(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminVerificationKeys.all, 'topups'] });
      queryClient.invalidateQueries({ queryKey: ['admin-master', 'dashboard'] });
      toast.success('Bukti top-up berhasil di-approve.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal menyetujui bukti top-up.'));
    },
  });
}

export function useRejectTopupVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => rejectTopupVerification(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminVerificationKeys.all, 'topups'] });
      queryClient.invalidateQueries({ queryKey: ['admin-master', 'dashboard'] });
      toast.success('Bukti top-up berhasil di-reject.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal menolak bukti top-up.'));
    },
  });
}
