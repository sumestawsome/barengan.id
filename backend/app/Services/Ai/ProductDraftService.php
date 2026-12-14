<?php

namespace App\Services\Ai;

use App\Contracts\AiClient;
use Illuminate\Support\Str;
use RuntimeException;

class ProductDraftService
{
    /**
     * Key yang DILARANG keras muncul pada output AI (Human-in-the-Loop Guardrail).
     *
     * @var list<string>
     */
    private const FORBIDDEN_KEYS = [
        'price',
        'price_per_slot',
        'capacity',
        'duration_days',
        'open_duration_hours',
        'access_type',
        'publish_status',
        'status',
    ];

    /**
     * Key yang DIIZINKAN pada hasil draft produk & SEO.
     *
     * @var list<string>
     */
    private const ALLOWED_KEYS = [
        'name',
        'slug',
        'short_description',
        'description',
        'usage_guide',
        'faqs',
        'meta_title',
        'meta_description',
    ];

    public function __construct(
        private AiClient $aiClient
    ) {}

    /**
     * Hasilkan draft produk & SEO dalam mode Human-in-the-Loop (tidak menyimpan ke DB).
     *
     * @return array{
     *   name: string,
     *   slug: string,
     *   short_description: string,
     *   description: string,
     *   usage_guide: string,
     *   faqs: list<array{question: string, answer: string}>,
     *   meta_title: string,
     *   meta_description: string
     * }
     */
    public function generateDraft(string $prompt, ?string $categoryName = null): array
    {
        $systemPrompt = $this->buildSystemPrompt();
        $userPrompt = $this->buildUserPrompt($prompt, $categoryName);

        $rawOutput = $this->aiClient->complete($systemPrompt, $userPrompt, [
            'json' => true,
            'temperature' => 0.3,
        ]);

        $decoded = $this->decodeStrictJson($rawOutput);

        foreach (self::FORBIDDEN_KEYS as $forbiddenKey) {
            unset($decoded[$forbiddenKey]);
        }

        $filtered = array_intersect_key($decoded, array_flip(self::ALLOWED_KEYS));

        return $this->normalizeDraft($filtered);
    }

    private function buildSystemPrompt(): string
    {
        return <<<'PROMPT'
Kamu adalah Asisten Katalog & SEO untuk admin platform Barengan.id (patungan langganan layanan digital resmi berbasis reservation-based group buying).
Tugasmu adalah menyusun draft informasi produk, panduan pemakaian, 3 FAQ produk, dan metadata SEO dalam Bahasa Indonesia yang profesional, jelas, dan jujur.

ATURAN OUTPUT KERAS:
1. Kembalikan OUTPUT HANYA berupa object JSON valid tanpa teks pengantar, tanpa teks penutup, dan tanpa markdown code fence (```json).
2. JSON WAJIB hanya berisi 8 key berikut:
   - "name": string nama produk standar & jelas (contoh: "Canva Pro Team")
   - "slug": string slug URL huruf kecil dipisah tanda hubung
   - "short_description": string ringkasan 1-2 kalimat maksimal 180 karakter
   - "description": string deskripsi pemasaran informatif dalam format Markdown rapi
   - "usage_guide": string panduan langkah demi langkah aktivasi/pemakaian akun setelah grup aktif
   - "faqs": array berisi TEPAT 3 object {"question": "...", "answer": "..."} yang relevan dengan produk
   - "meta_title": string judul SEO maksimal 60 karakter
   - "meta_description": string deskripsi meta SEO maksimal 160 karakter
3. DILARANG KERAS menyertakan key harga, kapasitas, durasi, akses, maupun status terbit seperti: price, price_per_slot, capacity, duration_days, open_duration_hours, access_type, publish_status, status.
4. DILARANG mengarang angka harga rupiah, jumlah slot/kursi grup, masa aktif hari, atau tipe akses. Hal tersebut diisi manual oleh admin.
PROMPT;
    }

    private function buildUserPrompt(string $prompt, ?string $categoryName): string
    {
        $cleanPrompt = trim($prompt);
        $cleanCategory = $categoryName !== null ? trim($categoryName) : '';

        if ($cleanCategory !== '') {
            return "Instruksi Admin: {$cleanPrompt}\nKategori Produk: {$cleanCategory}";
        }

        return "Instruksi Admin: {$cleanPrompt}";
    }

    /**
     * @return array<string, mixed>
     */
    private function decodeStrictJson(string $rawOutput): array
    {
        $cleaned = trim($rawOutput);

        if (preg_match('/^```(?:json)?\s*(.*?)\s*```$/is', $cleaned, $matches) === 1) {
            $cleaned = trim($matches[1]);
        }

        $decoded = json_decode($cleaned, true);
        if (! is_array($decoded) || array_is_list($decoded)) {
            throw new RuntimeException('Output LLM bukan JSON object yang valid.');
        }

        return $decoded;
    }

    /**
     * @param  array<string, mixed>  $draft
     * @return array{
     *   name: string,
     *   slug: string,
     *   short_description: string,
     *   description: string,
     *   usage_guide: string,
     *   faqs: list<array{question: string, answer: string}>,
     *   meta_title: string,
     *   meta_description: string
     * }
     */
    private function normalizeDraft(array $draft): array
    {
        $name = $this->cleanText($draft['name'] ?? '');
        if ($name === '') {
            throw new RuntimeException('Draft AI tidak menyertakan nama produk (name).');
        }

        $rawSlug = $this->cleanText($draft['slug'] ?? '');
        $slug = Str::slug($rawSlug !== '' ? $rawSlug : $name);
        if ($slug === '') {
            $slug = Str::slug($name) ?: 'produk-patungan';
        }

        $shortDescription = $this->truncateClean($this->cleanText($draft['short_description'] ?? ''), 180);
        $description = trim((string) ($draft['description'] ?? ''));
        $usageGuide = trim((string) ($draft['usage_guide'] ?? ''));

        if ($shortDescription === '' || $description === '' || $usageGuide === '') {
            throw new RuntimeException('Draft AI tidak lengkap pada deskripsi atau panduan penggunaan.');
        }

        $faqs = $this->normalizeFaqs($draft['faqs'] ?? null);
        if (count($faqs) === 0) {
            throw new RuntimeException('Draft AI tidak menyertakan daftar FAQ yang valid.');
        }

        $metaTitle = $this->truncateClean($this->cleanText($draft['meta_title'] ?? $name), 60);
        $metaDescription = $this->truncateClean(
            $this->cleanText($draft['meta_description'] ?? $shortDescription),
            160
        );

        return [
            'name' => $name,
            'slug' => $slug,
            'short_description' => $shortDescription,
            'description' => $description,
            'usage_guide' => $usageGuide,
            'faqs' => $faqs,
            'meta_title' => $metaTitle,
            'meta_description' => $metaDescription,
        ];
    }

    /**
     * @return list<array{question: string, answer: string}>
     */
    private function normalizeFaqs(mixed $rawFaqs): array
    {
        if (! is_array($rawFaqs)) {
            return [];
        }

        $normalized = [];
        foreach ($rawFaqs as $item) {
            if (! is_array($item)) {
                continue;
            }
            $question = $this->cleanText($item['question'] ?? '');
            $answer = $this->cleanText($item['answer'] ?? '');
            if ($question === '' || $answer === '') {
                continue;
            }
            $normalized[] = [
                'question' => $question,
                'answer' => $answer,
            ];
            if (count($normalized) >= 3) {
                break;
            }
        }

        return $normalized;
    }

    private function cleanText(mixed $value): string
    {
        if (! is_string($value)) {
            return '';
        }

        return trim((string) (preg_replace('/\s+/', ' ', $value) ?? ''));
    }

    private function truncateClean(string $value, int $maxChars): string
    {
        if (mb_strlen($value) <= $maxChars) {
            return $value;
        }

        return rtrim(mb_substr($value, 0, $maxChars));
    }
}
