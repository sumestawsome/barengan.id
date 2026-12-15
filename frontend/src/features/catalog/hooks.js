import { useMutation, useQuery } from '@tanstack/react-query';
import { fetchProductBySlug, requestNewGroup } from './api';

export function useProductDetail(slug) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: Boolean(slug),
    retry: (failureCount, err) => {
      const status = err?.response?.status;
      if ([401, 403, 404, 422, 429].includes(status)) return false;
      return failureCount < 1;
    },
    refetchInterval: (query) => (query.state.status === 'error' ? false : 15000),
  });
}

export function useRequestGroupMutation() {
  return useMutation({
    mutationFn: requestNewGroup,
  });
}