import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  fetchAdminPlansForGroup,
  fetchAdminGroups,
  createAdminGroup,
  fetchAdminGroupDetail,
  saveGroupSharedCredentials,
  markGroupInviteSent,
  activateAdminGroup,
  cancelAdminGroupEmergency,
} from './api';

export const adminGroupsKeys = {
  all: ['admin-groups'],
  plans: () => [...adminGroupsKeys.all, 'plans'],
  list: (params = {}) => [...adminGroupsKeys.all, 'list', params],
  detail: (groupId) => [...adminGroupsKeys.all, 'detail', String(groupId)],
};

function getErrorMessage(err, fallback = 'Gagal memproses data grup.') {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
}

export function useAdminPlansForGroup(options = {}) {
  return useQuery({
    queryKey: adminGroupsKeys.plans(),
    queryFn: fetchAdminPlansForGroup,
    ...options,
  });
}

export function useAdminGroups(params = {}, options = {}) {
  return useQuery({
    queryKey: adminGroupsKeys.list(params),
    queryFn: () => fetchAdminGroups(params),
    ...options,
  });
}

export function useCreateAdminGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createAdminGroup(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminGroupsKeys.all, 'list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-master', 'dashboard'] });
      toast.success('Grup baru berstatus OPEN berhasil dibuat.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal membuat grup baru.'));
    },
  });
}

export function useAdminGroupDetail(groupId, options = {}) {
  return useQuery({
    queryKey: adminGroupsKeys.detail(groupId),
    queryFn: () => fetchAdminGroupDetail(groupId),
    enabled: Boolean(groupId),
    ...options,
  });
}

export function useSaveGroupSharedCredentials(groupId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => saveGroupSharedCredentials(groupId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGroupsKeys.detail(groupId) });
      queryClient.invalidateQueries({ queryKey: [...adminGroupsKeys.all, 'list'] });
      toast.success('Kredensial SHARED_LOGIN berhasil disimpan.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal menyimpan kredensial akun.'));
    },
  });
}

export function useMarkGroupInviteSent(groupId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, payload }) => markGroupInviteSent(groupId, orderId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGroupsKeys.detail(groupId) });
      queryClient.invalidateQueries({ queryKey: [...adminGroupsKeys.all, 'list'] });
      toast.success('Undangan peserta ditandai SENT.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal menandai undangan terkirim.'));
    },
  });
}

export function useActivateAdminGroup(groupId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => activateAdminGroup(groupId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGroupsKeys.detail(groupId) });
      queryClient.invalidateQueries({ queryKey: [...adminGroupsKeys.all, 'list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-master', 'dashboard'] });
      toast.success('Grup dan order terkait berhasil diaktifkan (ACTIVE).');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal mengaktifkan grup.'));
    },
  });
}

export function useCancelAdminGroupEmergency(groupId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => cancelAdminGroupEmergency(groupId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminGroupsKeys.detail(groupId) });
      queryClient.invalidateQueries({ queryKey: [...adminGroupsKeys.all, 'list'] });
      queryClient.invalidateQueries({ queryKey: ['admin-master', 'dashboard'] });
      toast.success('Grup berhasil dibatalkan secara darurat dan auto-refund dipicu.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Gagal membatalkan grup secara darurat.'));
    },
  });
}
