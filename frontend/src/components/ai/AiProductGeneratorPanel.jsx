import { useEffect, useRef, useState } from 'react';
import { Copy, Mic, MicOff, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import Alert from '@/components/ui/Alert';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card, { CardBody } from '@/components/ui/Card';
import Textarea from '@/components/ui/Textarea';
import apiClient from '@/lib/apiClient';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const SPEECH_ERROR_MESSAGES = {
  'not-allowed': 'Izin mikrofon ditolak oleh browser. Aktifkan izin mikrofon atau ketik instruksi secara manual.',
  'service-not-allowed': 'Layanan pengenalan suara tidak diizinkan pada browser ini.',
  'no-speech': 'Suara tidak terdeteksi. Silakan coba bicara lebih dekat ke mikrofon.',
  'audio-capture': 'Mikrofon tidak ditemukan pada perangkat ini.',
  network: 'Gangguan jaringan saat memproses pengenalan suara.',
};

/**
 * Panel AI Product & SEO Generator (Modul 2) untuk Admin Backpage.
 * Mendukung input teks + dikte suara Web Speech API (id-ID) dengan Human-in-the-Loop guardrails.
 */
export default function AiProductGeneratorPanel({
  onApplyDraft = null,
  categoryName = '',
}) {
  const [prompt, setPrompt] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [appliedDraft, setAppliedDraft] = useState(null);

  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');
  const finalTranscriptRef = useRef('');

  const isSpeechSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Abaikan error saat komponen unmount
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  function stopListening() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Abaikan jika sudah berhenti
      }
    }
    setIsListening(false);
  }

  function handleToggleSpeech() {
    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      toast.error('Browser Anda belum mendukung Web Speech API.');
      return;
    }

    if (isListening) {
      stopListening();
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'id-ID';
      recognition.interimResults = true;
      recognition.continuous = true;

      baseTextRef.current = prompt.trim();
      finalTranscriptRef.current = '';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const transcript = event.results[i]?.[0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalChunk += transcript;
          } else {
            interimChunk += transcript;
          }
        }

        if (finalChunk) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalChunk}`.trim();
        }

        const spoken = `${finalTranscriptRef.current} ${interimChunk}`.trim();
        const combined = baseTextRef.current
          ? `${baseTextRef.current} ${spoken}`.trim()
          : spoken;

        setPrompt(combined.slice(0, 1000));
      };

      recognition.onerror = (event) => {
        const message =
          SPEECH_ERROR_MESSAGES[event?.error] ||
          'Gagal merekam suara. Silakan ketik instruksi secara manual.';
        toast.error(message);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      toast.error('Tidak dapat memulai perekaman mikrofon.');
      setIsListening(false);
    }
  }

  async function handleGenerateDraft() {
    if (isListening) {
      stopListening();
    }

    const trimmedPrompt = prompt.trim();
    if (trimmedPrompt.length < 5) {
      toast.error('Masukkan instruksi produk minimal 5 karakter terlebih dahulu.');
      return;
    }

    setIsGenerating(true);

    try {
      const requestBody = {
        prompt: trimmedPrompt,
      };
      if (categoryName && categoryName.trim()) {
        requestBody.category_name = categoryName.trim();
      }

      const response = await apiClient.post('/admin/ai/product-draft', requestBody);
      const rawDraft = response.data?.data;

      if (!rawDraft || typeof rawDraft !== 'object') {
        toast.error('Format respons draft AI tidak valid.');
        return;
      }

      // Guardrail frontend: hanya teruskan field teks & SEO (tanpa harga/kapasitas/durasi/access_type/status)
      const safeDraft = {
        name: rawDraft.name ?? '',
        slug: rawDraft.slug ?? '',
        short_description: rawDraft.short_description ?? '',
        description: rawDraft.description ?? '',
        usage_guide: rawDraft.usage_guide ?? '',
        faqs: Array.isArray(rawDraft.faqs) ? rawDraft.faqs : [],
        meta_title: rawDraft.meta_title ?? '',
        meta_description: rawDraft.meta_description ?? '',
      };

      onApplyDraft?.(safeDraft);
      setAppliedDraft(safeDraft);
      toast.success(
        response.data?.message ||
          'Draft produk & SEO berhasil dibuat dan diterapkan ke form.'
      );
    } catch (err) {
      const apiMsg =
        err?.response?.data?.message ||
        'Gagal menghasilkan draft produk dengan AI. Coba beberapa saat lagi.';
      toast.error(apiMsg);
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleCopyFaqs() {
    if (!appliedDraft?.faqs?.length) return;
    const text = appliedDraft.faqs
      .map((item, index) => `${index + 1}. Q: ${item.question}\n   A: ${item.answer}`)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      toast.success('3 FAQ rekomendasi AI berhasil disalin.');
    } catch {
      toast.error('Gagal menyalin ke clipboard browser.');
    }
  }

  return (
    <Card className="bg-[#EBF3FE]/50 border-[#023E8A]/20">
      <CardBody className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#023E8A]/10 text-[#023E8A]">
                <Sparkles className="h-4 w-4" />
              </span>
              <Badge variant="primary">AI Product &amp; SEO Generator</Badge>
              {isListening ? (
                <Badge variant="danger" className="animate-pulse">
                  Mikrofon Aktif — Mendengarkan (id-ID)
                </Badge>
              ) : null}
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Buat Draft Deskripsi, Panduan &amp; SEO Otomatis
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Ketik atau diktekan ringkasan produk (misalnya: &ldquo;Buatkan draft produk Canva Pro Team untuk desain kolaboratif tim&rdquo;). Anda dapat mengedit hasil transkrip suara sebelum menekan Generate Draft AI.
            </p>
          </div>
        </div>

        {!isSpeechSupported ? (
          <Alert variant="warning" title="Input Suara Tidak Didukung Browser Ini">
            Browser Anda belum mendukung Web Speech API (SpeechRecognition). Gunakan browser berbasis Chromium/Edge untuk dikte suara, atau langsung ketik instruksi pada kolom di bawah ini.
          </Alert>
        ) : null}

        <div className="space-y-2">
          <label
            htmlFor="ai-product-prompt"
            className="block text-xs font-semibold text-slate-700"
          >
            Instruksi Produk &amp; Transkrip Suara
          </label>
          <Textarea
            id="ai-product-prompt"
            rows={3}
            maxLength={1000}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            disabled={isGenerating}
            placeholder="Contoh: Buatkan draft produk CapCut Pro untuk kreator video TikTok dan Reels..."
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {isSpeechSupported ? (
              <Button
                type="button"
                variant={isListening ? 'danger' : 'outline'}
                size="md"
                onClick={handleToggleSpeech}
                disabled={isGenerating}
                leftIcon={
                  isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )
                }
              >
                {isListening ? 'Stop Rekam' : 'Rekam Suara'}
              </Button>
            ) : null}

            {prompt.trim() ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isGenerating || isListening}
                onClick={() => setPrompt('')}
              >
                Bersihkan Teks
              </Button>
            ) : null}
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            isLoading={isGenerating}
            disabled={isGenerating || prompt.trim().length < 5}
            onClick={handleGenerateDraft}
            leftIcon={<Sparkles className="h-4 w-4" />}
          >
            {isGenerating ? 'Menghasilkan Draft...' : 'Generate Draft AI'}
          </Button>
        </div>

        {appliedDraft ? (
          <div className="space-y-3 pt-1">
            <Alert variant="info" title="Human-in-the-Loop: Status Produk Masih DRAFT">
              Draft teks dan SEO telah diisikan ke form produk. Sesuai aturan keamanan bisnis, AI tidak mengisi data komersial — admin <strong>wajib</strong> memeriksa dan melengkapi <strong>Harga per Slot, Kapasitas Grup, Durasi, dan Tipe Akses (INVITE / SHARED_LOGIN)</strong> pada menu Paket sebelum mempublikasikan produk.
            </Alert>

            {appliedDraft.faqs.length > 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    Rekomendasi 3 FAQ Produk dari AI
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyFaqs}
                    leftIcon={<Copy className="h-3.5 w-3.5" />}
                  >
                    Salin FAQ
                  </Button>
                </div>
                <div className="divide-y divide-slate-100">
                  {appliedDraft.faqs.map((faq, idx) => (
                    <div key={`${faq.question}-${idx}`} className="py-2 first:pt-0 last:pb-0">
                      <p className="text-xs font-semibold text-slate-900">
                        {idx + 1}. {faq.question}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
