import { create } from 'zustand';

const initialState = {
  search: '',
  categorySlug: '',
  accessType: '',
  page: 1,
};

export const useCatalogFilterStore = create((set) => ({
  ...initialState,
  setSearch: (search) => set({ search, page: 1 }),
  setCategorySlug: (categorySlug) => set({ categorySlug, page: 1 }),
  setAccessType: (accessType) => set({ accessType, page: 1 }),
  setPage: (page) => set({ page }),
  resetFilters: () => set({ ...initialState }),
}));
