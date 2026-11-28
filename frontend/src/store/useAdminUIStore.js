import { create } from 'zustand';

const useAdminUIStore = create((set) => ({
  isSidebarExpanded: true,
  selectedProductStatus: 'ALL',
  keywordFilter: '',
  isCategoryModalOpen: false,
  selectedCategory: null,

  setSidebarExpanded: (isSidebarExpanded) => set({ isSidebarExpanded }),
  toggleSidebarExpanded: () =>
    set((state) => ({ isSidebarExpanded: !state.isSidebarExpanded })),
  setSelectedProductStatus: (selectedProductStatus) =>
    set({ selectedProductStatus }),
  setKeywordFilter: (keywordFilter) => set({ keywordFilter }),
  openCategoryModal: (category = null) =>
    set({ isCategoryModalOpen: true, selectedCategory: category }),
  closeCategoryModal: () =>
    set({ isCategoryModalOpen: false, selectedCategory: null }),
}));

export { useAdminUIStore };
export default useAdminUIStore;