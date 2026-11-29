<?php

namespace App\Services\Ai;

use App\Contracts\AiClient;
use Illuminate\Support\Str;

class FakeAiClient implements AiClient
{
    public function complete(string $systemPrompt, string $userPrompt, array $options = []): string
    {
        $normalizedSystem = mb_strtolower($systemPrompt);
        $normalizedUser = mb_strtolower($userPrompt);
        $combined = $normalizedSystem.' '.$normalizedUser;

        if (str_contains($combined, 'jawab ok saja') || trim($normalizedUser) === 'ok') {
            return 'OK';
        }

        if ($this->isProductDraftContext($combined, $options)) {
            return $this->buildProductDraftJson($userPrompt);
        }

        return $this->buildChatbotFallback($userPrompt);
    }

    private function isProductDraftContext(string $combined, array $options): bool
    {
        if (! empty($options['json'])) {
            return true;
        }

        foreach (['product draft', 'draft produk', 'meta_title', 'meta_description', 'usage_guide', 'seo produk', 'generator deskripsi'] as $keyword) {
            if (str_contains($combined, $keyword)) {
                return true;
            }
        }

        return false;
    }

    private function buildProductDraftJson(string $userPrompt): string
    {
        $extractedPrompt = $userPrompt;
        if (preg_match('/Instruksi Admin:\s*(.+?)(?:\R|$)/u', $userPrompt, $matches) === 1) {
            $extractedPrompt = $matches[1];
        }

        $rawTitle = trim(preg_replace('/\s+/', ' ', strip_tags($extractedPrompt)) ?? '');
        $productName = $rawTitle !== '' && mb_strlen($rawTitle) <= 38
            ? Str::title($rawTitle)
            : 'Layanan Digital Patungan';

        $slug = Str::slug($productName) ?: 'layanan-digital-patungan';
        $metaTitle = mb_substr("Patungan {$productName} | Barengan.id", 0, 60);

        $draft = [
            'name' => $productName,
            'slug' => $slug,
            'short_description' => mb_substr("Patungan resmi {$productName} dengan slot terkunci aman dan transparansi kuota real-time.", 0, 180),
            'description' => "## {$productName}\n\n{$productName} memudahkan pengguna menikmati layanan digital premium secara hemat melalui sistem reservation-based group buying Barengan.id. Slot langsung dikunci saat checkout dan kredensial dikelola aman.",
            'usage_guide' => "1. Selesaikan pembayaran hingga status order menjadi PAID.\n2. Tunggu grup penuh dan admin mengaktifkan layanan.\n3. Buka menu Credential Vault di akunmu untuk melihat panduan akses atau tautan undangan.",
            'faqs' => [
                [
                    'question' => "Bagaimana mekanisme akses {$productName}?",
                    'answer' => 'Akses dibagikan sesuai tipe paket (undangan email pribadi atau kredensial di Credential Vault) setelah seluruh kuota grup terpenuhi dan aktif.',
                ],
                [
                    'question' => 'Bagaimana jika kuota grup tidak terpenuhi hingga batas waktu?',
                    'answer' => 'Dana dikembalikan 100% tanpa potongan langsung ke saldo dompet Barengan.id untuk digunakan kembali pada grup lain.',
                ],
                [
                    'question' => 'Apakah saya bisa membatalkan pesanan setelah membayar?',
                    'answer' => 'Pembatalan mandiri hanya tersedia saat pesanan masih menunggu pembayaran atau revisi bukti bayar. Pesanan yang sudah lunas menjaga progres anggota grup lain.',
                ],
            ],
            'meta_title' => $metaTitle,
            'meta_description' => mb_substr("Gabung patungan {$productName} di Barengan.id dengan penguncian slot atomik dan garansi auto-refund 100% ke saldo dompet.", 0, 160),
        ];

        return json_encode($draft, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    private function buildChatbotFallback(string $userPrompt): string
    {
        $normalized = mb_strtolower($userPrompt);

        if (str_contains($normalized, 'refund') || str_contains($normalized, 'kembali') || str_contains($normalized, 'gagal')) {
            return 'Jika grup patungan gagal penuh hingga batas waktu atau dibatalkan sebelum aktif, dana dikembalikan 100% secara otomatis ke Saldo Dompet Barengan.id (tanpa fitur tarik tunai/withdraw). Saldo dapat langsung dipakai untuk mengikuti grup atau produk lain.';
        }

        if (str_contains($normalized, 'bayar') || str_contains($normalized, 'hold') || str_contains($normalized, 'slot')) {
            return 'Slot patungan dikunci di server saat checkout berhasil (batas tahan transfer manual 30 menit). Silakan cek daftar produk dan sisa slot grup OPEN terbaru langsung pada halaman katalog Barengan.id.';
        }

        return 'Halo! Saya asisten Barengan.id (mode cadangan deterministik). Silakan lihat katalog produk resmi kami untuk memilih paket berstatus PUBLISHED dan mengecek sisa slot grup OPEN secara real-time. Seluruh pembayaran dilindungi sistem kunci slot dan jaminan auto-refund 100% ke saldo dompet bila grup gagal terkumpul.';
    }
}
