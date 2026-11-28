import { create } from 'zustand';

export const useAdminUIStore = create((set) => ({
  sidebarCollapsed: false,
  activeVerificationTab: 'payments',
  groupStatusFilter: 'all',

  setSidebarCollapsed: (collapsed) =>
    set({ sidebarCollapsed: Boolean(collapsed) }),

  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  setActiveVerificationTab: (tab) =>
    set({ activeVerificationTab: tab }),

  setGroupStatusFilter: (status) =>
    set({ groupStatusFilter: status }),

  resetAdminUI: () =>
    set({
      sidebarCollapsed: false,
      activeVerificationTab: 'payments',
      groupStatusFilter: 'all',
    }),
}));