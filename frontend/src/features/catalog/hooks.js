import { useMutation, useQuery } from '@tanstack/react-query';
import { fetchProductBySlug, requestNewGroup } from './api';

export function useProductDetail(slug) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: Boolean(slug),
    refetchInterval: 15000,
  });
}

export function useRequestGroupMutation() {
  return useMutation({
    mutationFn: requestNewGroup,
  });
}