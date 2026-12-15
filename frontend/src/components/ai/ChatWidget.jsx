import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bot, MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, CardBody, CardFooter, CardHeader, Input } from '@/components/ui';
import useAiChatStore from '@/store/useAiChatStore';

const QUICK_PROMPTS = [
  'Cek slot Canva Pro',
  'Cara kerja patungan?',
  'Bagaimana jika kuota tidak penuh?',
];

function formatRupiah(value) {
  const num = Number(value || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

export default function ChatWidget() {
  const {
    isOpen,
    messages,
    isLoading,
    toggleOpen,
    closeChat,
    clearMessages,
    sendMessage,
  } = useAiChatStore();

  const [inputValue, setInputValue] = useState('');
  const listEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;
    const text = inputValue;
    setInputValue('');
    try {
      await sendMessage(text);
    } catch {
      // Penanganan error 403/409/422 ditangani di store agar tidak memicu unhandled rejection
    }
  };

  const handleQuickPrompt = async (prompt) => {
    if (isLoading) return;
    try {
      await sendMessage(prompt);
    } catch {
      // Penanganan error 403/409/422 ditangani di store agar tidak memicu unhandled rejection
    }
  };

  const showQuickPrompts = messages.length <= 1;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 font-sans sm:bottom-5 sm:right-5">
      {isOpen ? (
        <Card className="w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-none sm:w-96">
          <CardHeader className="flex items-center justify-between gap-2 border-b border-[#023E8A] bg-[#023E8A] px-3.5 py-3 text-white sm:px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
                <Bot className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold leading-tight">
                  Asisten Barengan.id
                </h2>
                <p className="truncate text-[11px] text-blue-100">
                  Info katalog, slot OPEN &amp; FAQ resmi
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={clearMessages}
                title="Mulai percakapan baru"
                aria-label="Reset percakapan"
                className="cursor-pointer rounded-lg p-1.5 text-blue-100 transition-colors hover:bg-white/15 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={closeChat}
                title="Tutup chat"
                aria-label="Tutup panel asisten chat"
                className="cursor-pointer rounded-lg p-1.5 text-blue-100 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </CardHeader>

          <CardBody className="h-80 space-y-3 overflow-y-auto bg-[#F4F6F9]/60 p-3 sm:h-96 sm:p-3.5">
            {messages.map((msg, msgIdx) => {
              const isUser = msg.role === 'user';
              const plans = Array.isArray(msg.recommended_plans)
                ? msg.recommended_plans
                : [];

              return (
                <div
                  key={msg?.id ?? `msg-${msgIdx}`}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-2`}
                >
                  <div
                    className={
                      isUser
                        ? 'max-w-[85%] whitespace-pre-line break-words rounded-xl rounded-br-sm bg-[#023E8A] px-3.5 py-2.5 text-xs leading-relaxed text-white sm:text-sm'
                        : 'max-w-[90%] whitespace-pre-line break-words rounded-xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 sm:text-sm'
                    }
                  >
                    {!isUser && msg.fallback ? (
                      <div className="mb-1.5">
                        <Badge variant="neutral" className="px-2 py-0 text-[10px]">
                          <Sparkles className="h-2.5 w-2.5" />
                          Mode Cadangan
                        </Badge>
                      </div>
                    ) : null}
                    <p>{msg.content}</p>
                  </div>

                  {!isUser && plans.length > 0 ? (
                    <div className="w-full max-w-[92%] space-y-2">
                      {plans.map((plan, planIdx) => {
                        const remaining = Number(plan.remaining_slots ?? 0);
                        return (
                          <div
                            key={plan?.id ?? `${plan?.product_slug ?? 'plan'}-${planIdx}`}
                            className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {plan.product_name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {plan.plan_name} ·{' '}
                                  <span className="tabular-nums">{plan.duration_days} hari</span>
                                </p>
                              </div>
                              <Badge
                                variant={remaining > 0 ? 'success' : 'warning'}
                                className="shrink-0 text-[10px] tabular-nums"
                              >
                                {remaining > 0
                                  ? `${remaining} slot sisa`
                                  : 'Request Grup'}
                              </Badge>
                            </div>

                            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1">
                              <span className="text-xs font-extrabold tabular-nums text-[#023E8A]">
                                {formatRupiah(plan.price)}
                                <span className="text-[11px] font-normal text-slate-500">
                                  /slot
                                </span>
                              </span>

                              <Link
                                to={`/products/${encodeURIComponent(plan.product_slug)}`}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#EBF3FE] px-2.5 py-1 text-[11px] font-semibold text-[#023E8A] transition-colors hover:bg-[#DCEAFE]"
                              >
                                <span>Lihat Paket</span>
                                <ArrowRight className="h-3 w-3" />
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {showQuickPrompts && !isLoading ? (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-slate-500">
                  Pertanyaan cepat:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleQuickPrompt(prompt)}
                      className="cursor-pointer rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#023E8A] hover:bg-[#EBF3FE] hover:text-[#023E8A]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {isLoading ? (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-1.5 rounded-xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#023E8A]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#023E8A] [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#023E8A] [animation-delay:300ms]" />
                  <span className="ml-1">Menyiapkan jawaban...</span>
                </div>
              </div>
            ) : null}

            <div ref={listEndRef} />
          </CardBody>

          <CardFooter className="border-t border-slate-200 bg-white p-3">
            <form onSubmit={handleSubmit} className="flex w-full min-w-0 items-center gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  maxLength={500}
                  placeholder="Tanya paket, slot, atau FAQ..."
                  disabled={isLoading}
                  aria-label="Tulis pesan untuk asisten Barengan.id"
                />
              </div>
              <Button
                type="submit"
                size="md"
                disabled={isLoading || !inputValue.trim()}
                className="shrink-0 px-3"
                aria-label="Kirim pesan"
              >
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </CardFooter>
        </Card>
      ) : null}

      <button
        type="button"
        onClick={toggleOpen}
        aria-label={isOpen ? 'Tutup asisten chat' : 'Buka asisten Barengan.id'}
        className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border border-[#023E8A] bg-[#023E8A] px-4 text-sm font-semibold text-white shadow-none transition-colors duration-150 hover:bg-[#022F6B] active:bg-[#012454]"
      >
        {isOpen ? (
          <>
            <X className="h-4 w-4 shrink-0" />
            <span>Tutup</span>
          </>
        ) : (
          <>
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>Tanya AI</span>
          </>
        )}
      </button>
    </div>
  );
}