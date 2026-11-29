import { create } from 'zustand';

const useAdminUIStore = create((set) => ({
  isSidebarExpanded: true,
  selectedProductStatus: 'ALL',
  keywordFilter: '',
  isCategoryModalOpen: false,
  selectedCategory: null,

  sidebarCollapsed: false,
  activeVerificationTab: 'all',
  groupStatusFilter: 'all',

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

  setSidebarCollapsed: (collapsed) =>
    set((state) => ({
      sidebarCollapsed:
        typeof collapsed === 'function'
          ? collapsed(state.sidebarCollapsed)
          : Boolean(collapsed),
    })),
  toggleSidebarCollapsed: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setActiveVerificationTab: (activeVerificationTab) =>
    set({ activeVerificationTab }),
  setGroupStatusFilter: (groupStatusFilter) => set({ groupStatusFilter }),
}));

export { useAdminUIStore };
export default useAdminUIStore;
