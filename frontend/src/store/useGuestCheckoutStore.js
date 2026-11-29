import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const emptyIntent = {
  intentMode: null, // 'JOIN' | 'REQUEST'
  productSlug: null,
  planId: null,
  groupId: null,
  returnUrl: null,
};

export const useGuestCheckoutStore = create(
  persist(
    (set) => ({
      ...emptyIntent,
      setPendingIntent: ({
        intentMode,
        mode,
        productSlug = null,
        planId = null,
        groupId = null,
        returnUrl = '/checkout',
      }) =>
        set({
          intentMode: intentMode ?? mode ?? 'JOIN',
          productSlug,
          planId: planId ?? null,
          groupId: groupId ?? null,
          returnUrl,
        }),
      setPendingCheckout: ({
        intentMode,
        mode,
        productSlug = null,
        planId = null,
        groupId = null,
        returnUrl = '/checkout',
      }) =>
        set({
          intentMode: intentMode ?? mode ?? 'JOIN',
          productSlug,
          planId: planId ?? null,
          groupId: groupId ?? null,
          returnUrl,
        }),
      clearPendingIntent: () => set({ ...emptyIntent }),
    }),
    {
      name: 'barengan-guest-checkout-intent',
    }
  )
);