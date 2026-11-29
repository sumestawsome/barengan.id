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
    await sendMessage(text);
  };

  const handleQuickPrompt = async (prompt) => {
    if (isLoading) return;
    await sendMessage(prompt);
  };

  const showQuickPrompts = messages.length <= 1;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3 font-sans">
      {isOpen ? (
        <Card className="w-[calc(100vw-2.5rem)] sm:w-96 rounded-xl border border-slate-200 bg-white shadow-none overflow-hidden">
          <CardHeader className="px-4 py-3 bg-[#023E8A] text-white border-b border-[#023E8A] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
                <Bot className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-tight truncate">
                  Asisten Barengan.id
                </h2>
                <p className="text-[11px] text-blue-100 truncate">
                  Info katalog, slot OPEN &amp; FAQ resmi
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={clearMessages}
                title="Mulai percakapan baru"
                aria-label="Reset percakapan"
                className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={closeChat}
                title="Tutup chat"
                aria-label="Tutup asisten chat"
                className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </CardHeader>

          <CardBody className="p-3.5 h-80 sm:h-96 overflow-y-auto bg-[#F4F6F9]/60 space-y-3">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const plans = Array.isArray(msg.recommended_plans)
                ? msg.recommended_plans
                : [];

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-2`}
                >
                  <div
                    className={
                      isUser
                        ? 'max-w-[85%] rounded-xl rounded-br-sm bg-[#023E8A] text-white px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line'
                        : 'max-w-[90%] rounded-xl rounded-bl-sm bg-white border border-slate-200 text-slate-800 px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line'
                    }
                  >
                    {!isUser && msg.fallback ? (
                      <div className="mb-1.5">
                        <Badge variant="neutral" className="text-[10px] px-2 py-0">
                          <Sparkles className="w-2.5 h-2.5" />
                          Mode Cadangan
                        </Badge>
                      </div>
                    ) : null}
                    <p>{msg.content}</p>
                  </div>

                  {!isUser && plans.length > 0 ? (
                    <div className="w-full max-w-[92%] space-y-2">
                      {plans.map((plan) => {
                        const remaining = Number(plan.remaining_slots ?? 0);
                        return (
                          <div
                            key={plan.id}
                            className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {plan.product_name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {plan.plan_name} ·{' '}
                                  <span className="tabular-nums">{plan.duration_days} hari</span>
                                </p>
                              </div>
                              <Badge
                                variant={remaining > 0 ? 'success' : 'warning'}
                                className="text-[10px] shrink-0 tabular-nums"
                              >
                                {remaining > 0
                                  ? `${remaining} slot sisa`
                                  : 'Request Grup'}
                              </Badge>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                              <span className="text-xs font-extrabold text-[#023E8A] tabular-nums">
                                {formatRupiah(plan.price)}
                                <span className="text-[11px] font-normal text-slate-500">
                                  /slot
                                </span>
                              </span>

                              <Link
                                to={`/products/${encodeURIComponent(plan.product_slug)}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#EBF3FE] hover:bg-[#DCEAFE] text-[#023E8A] px-2.5 py-1 text-[11px] font-semibold transition-colors"
                              >
                                <span>Lihat Paket</span>
                                <ArrowRight className="w-3 h-3" />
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
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500">
                  Pertanyaan cepat:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleQuickPrompt(prompt)}
                      className="rounded-full border border-slate-200 bg-white hover:border-[#023E8A] hover:bg-[#EBF3FE] text-slate-700 hover:text-[#023E8A] px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {isLoading ? (
              <div className="flex items-start">
                <div className="rounded-xl rounded-bl-sm bg-white border border-slate-200 px-3.5 py-2.5 text-xs text-slate-500 inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#023E8A] animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#023E8A] animate-bounce [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#023E8A] animate-bounce [animation-delay:300ms]" />
                  <span className="ml-1">Menyiapkan jawaban...</span>
                </div>
              </div>
            ) : null}

            <div ref={listEndRef} />
          </CardBody>

          <CardFooter className="p-3 bg-white border-t border-slate-200">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <div className="flex-1">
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
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </CardFooter>
        </Card>
      ) : null}

      <button
        type="button"
        onClick={toggleOpen}
        aria-label={isOpen ? 'Tutup asisten chat' : 'Buka asisten Barengan.id'}
        className="inline-flex items-center gap-2 rounded-full bg-[#023E8A] hover:bg-[#022F6B] active:bg-[#012454] text-white px-4 h-12 text-sm font-semibold border border-[#023E8A] shadow-none transition-colors duration-150 cursor-pointer"
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4 shrink-0" />
            <span>Tutup</span>
          </>
        ) : (
          <>
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Tanya AI</span>
          </>
        )}
      </button>
    </div>
  );
}
