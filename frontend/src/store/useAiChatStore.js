import { create } from 'zustand';
import apiClient from '@/lib/apiClient';

const WELCOME_MESSAGE = {
  id: 'welcome-assistant',
  role: 'assistant',
  content:
    'Halo! Saya Asisten Barengan.id. Tanyakan rekomendasi paket patungan, sisa slot grup OPEN, atau aturan refund saldo dompet di sini.',
  recommended_plan_ids: [],
  recommended_plans: [],
  fallback: false,
};

function createMessageId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useAiChatStore = create((set, get) => ({
  isOpen: false,
  messages: [WELCOME_MESSAGE],
  isLoading: false,
  error: null,

  toggleOpen: () => set((state) => ({ isOpen: !state.isOpen })),
  openChat: () => set({ isOpen: true }),
  closeChat: () => set({ isOpen: false }),
  clearMessages: () =>
    set({
      messages: [WELCOME_MESSAGE],
      isLoading: false,
      error: null,
    }),

  sendMessage: async (text) => {
    const trimmed = String(text || '').trim().slice(0, 500);
    if (!trimmed || get().isLoading) return;

    const currentMessages = get().messages;
    const history = currentMessages
      .filter((msg) => msg.id !== WELCOME_MESSAGE.id && (msg.role === 'user' || msg.role === 'assistant'))
      .slice(-6)
      .map((msg) => ({
        role: msg.role,
        content: String(msg.content || '').slice(0, 500),
      }));

    const userMsg = {
      id: createMessageId('user'),
      role: 'user',
      content: trimmed,
      recommended_plan_ids: [],
      recommended_plans: [],
      fallback: false,
    };

    set((state) => ({
      messages: [...state.messages, userMsg],
      isLoading: true,
      error: null,
    }));

    try {
      const response = await apiClient.post('/ai/chat', {
        message: trimmed,
        history,
      });

      const payload = response?.data?.data ?? {};
      const assistantMsg = {
        id: createMessageId('assistant'),
        role: 'assistant',
        content:
          payload.reply ||
          'Maaf, saat ini asisten tidak dapat memproses jawaban. Silakan cek katalog kami.',
        recommended_plan_ids: Array.isArray(payload.recommended_plan_ids)
          ? payload.recommended_plan_ids
          : [],
        recommended_plans: Array.isArray(payload.recommended_plans)
          ? payload.recommended_plans
          : [],
        fallback: Boolean(payload.fallback),
      };

      set((state) => ({
        messages: [...state.messages, assistantMsg],
        isLoading: false,
      }));
    } catch (err) {
      const status = err?.response?.status;
      const friendlyError =
        status === 429
          ? 'Terlalu banyak permintaan dalam 1 menit. Tunggu sebentar sebelum bertanya lagi ya.'
          : err?.response?.data?.message ||
            'Koneksi ke asisten AI terganggu. Silakan coba lagi sebentar.';

      const fallbackReply = {
        id: createMessageId('assistant'),
        role: 'assistant',
        content: friendlyError,
        recommended_plan_ids: [],
        recommended_plans: [],
        fallback: true,
      };

      set((state) => ({
        messages: [...state.messages, fallbackReply],
        isLoading: false,
        error: friendlyError,
      }));
    }
  },
}));

export default useAiChatStore;
