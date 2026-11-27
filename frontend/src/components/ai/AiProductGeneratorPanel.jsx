import { Sparkles } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';

/**
 * Stub sementara AI Modul 2 (Product & SEO Generator Backpage) untuk Fase 0.
 * Menerima prop onApplyDraft(draft) yang akan diisi oleh FE-2 pada form produk.
 * Akan diaktifkan penuh oleh Leader pada Task L-06.
 */
export default function AiProductGeneratorPanel({ onApplyDraft = null }) {
  return (
    <div className="rounded-xl bg-[#EBF3FE]/60 border border-[#023E8A]/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#023E8A]/10 text-[#023E8A]">
            <Sparkles className="w-4 h-4" />
          </span>
          <Badge variant="primary">AI Assistant — Segera Hadir</Badge>
        </div>
        <h3 className="text-sm font-bold text-slate-900">
          Generator Deskripsi, Panduan &amp; SEO Produk Otomatis
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
          Buat draf nama, deskripsi pemasaran, panduan akses, FAQ, dan metadata SEO melalui teks atau suara. Status produk tetap Draf agar harga dan kapasitas diverifikasi manual oleh admin.
        </p>
      </div>
      <div className="shrink-0">
        <Button
          type="button"
          variant="soft"
          disabled
          onClick={() => onApplyDraft?.(null)}
          leftIcon={<Sparkles className="w-4 h-4" />}
        >
          Generate dengan AI (Hadir di Fase AI)
        </Button>
      </div>
    </div>
  );
}
