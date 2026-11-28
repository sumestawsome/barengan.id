<?php

namespace Database\Seeders;

use App\Enums\AccessType;
use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\Faq;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Schema;

class ProductPlanFaqSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $reviewerId = Schema::hasColumn('users', 'role')
            ? User::where('role', 'admin')->value('id')
            : null;

        $desain = Category::where('slug', 'desain')->firstOrFail();
        $streaming = Category::where('slug', 'streaming')->firstOrFail();
        $musik = Category::where('slug', 'musik')->firstOrFail();

        $catalog = [
            [
                'category_id' => $desain->id,
                'name' => 'Canva Pro Team',
                'slug' => 'canva-pro-team',
                'short_description' => 'Akses penuh fitur desain Canva Pro, Brand Kit, Magic Studio, dan jutaan aset premium.',
                'description' => 'Nikmati seluruh fitur premium Canva Pro Team secara legal melalui undangan resmi ke email pribadimu. Desain tetap tersimpan privat di akun masing-masing anggota tim tanpa tercampur dengan anggota lain.',
                'usage_guide' => "1. Masukkan alamat email akun Canva pribadimu saat checkout.\n2. Setelah kuota grup terpenuhi dan diaktifkan admin, cek kotak masuk (Inbox/Spam) email tersebut.\n3. Klik tombol 'Join Team' pada email undangan resmi dari Canva.\n4. Selesai! Pastikan ruang kerja (workspace) di pojok kiri atas Canva sudah beralih ke tim Barengan.",
                'publish_status' => ProductStatus::PUBLISHED,
                'meta_title' => 'Patungan Canva Pro Team Murah & Legal — Barengan.id',
                'meta_description' => 'Gabung patungan Canva Pro Team resmi via invite email pribadi. Slot terkunci aman dengan jaminan auto-refund 100%.',
                'reviewed_by' => $reviewerId,
                'plans' => [
                    [
                        'name' => '1 Bulan',
                        'duration_days' => 30,
                        'capacity' => 5,
                        'price_per_slot' => 15000.00,
                        'open_duration_hours' => 72,
                        'access_type' => AccessType::INVITE,
                        'is_active' => true,
                    ],
                    [
                        'name' => '3 Bulan',
                        'duration_days' => 90,
                        'capacity' => 5,
                        'price_per_slot' => 40000.00,
                        'open_duration_hours' => 72,
                        'access_type' => AccessType::INVITE,
                        'is_active' => true,
                    ],
                ],
                'faqs' => [
                    [
                        'question' => 'Apakah desain saya di Canva Pro Team bisa dilihat anggota lain?',
                        'answer' => 'Tidak. Setiap anggota masuk menggunakan akun email pribadi masing-masing sehingga seluruh file desain tetap privat dan tidak dibagikan otomatis ke anggota lain.',
                        'sort_order' => 1,
                    ],
                    [
                        'question' => 'Bagaimana cara menerima akses Canva Pro Team?',
                        'answer' => 'Sistem menggunakan metode INVITE. Admin akan mengirimkan undangan resmi ke email Canva yang kamu daftarkan saat checkout setelah grup penuh.',
                        'sort_order' => 2,
                    ],
                ],
            ],
            [
                'category_id' => $musik->id,
                'name' => 'Spotify Family',
                'slug' => 'spotify-family',
                'short_description' => 'Streaming musik bebas iklan kualitas tinggi dan mode offline lewat akun Spotify pribadimu.',
                'description' => 'Dengarkan jutaan lagu dan podcast tanpa jeda iklan dengan Spotify Premium Family. Kamu tetap menggunakan akun Spotify pribadimu sehingga playlist, Liked Songs, dan algoritma rekomendasi tidak bercampur dengan anggota lain.',
                'usage_guide' => "1. Isi alamat email akun Spotify pribadimu saat melakukan checkout.\n2. Tunggu hingga kuota 6 slot grup terpenuhi dan admin mengirimkan tautan undangan.\n3. Buka tautan undangan Spotify Family dan masukkan alamat patokan yang tertera pada panduan grup.\n4. Akun Spotify pribadimu langsung aktif menjadi Premium.",
                'publish_status' => ProductStatus::PUBLISHED,
                'meta_title' => 'Patungan Spotify Premium Family Legal — Barengan.id',
                'meta_description' => 'Patungan Spotify Family 6 slot resmi via undangan email pribadi. Playlist tetap aman dan bebas iklan.',
                'reviewed_by' => $reviewerId,
                'plans' => [
                    [
                        'name' => '1 Bulan',
                        'duration_days' => 30,
                        'capacity' => 6,
                        'price_per_slot' => 18000.00,
                        'open_duration_hours' => 72,
                        'access_type' => AccessType::INVITE,
                        'is_active' => true,
                    ],
                ],
                'faqs' => [
                    [
                        'question' => 'Apakah playlist dan riwayat lagu saya aman?',
                        'answer' => 'Sangat aman. Kamu menggunakan akun Spotify pribadi melalui undangan resmi Family Plan, bukan berbagi password akun.',
                        'sort_order' => 1,
                    ],
                    [
                        'question' => 'Apakah akun Spotify lama saya bisa dipakai?',
                        'answer' => 'Bisa, selama akun tersebut tidak sedang tergabung dalam paket Family lain dalam 12 bulan terakhir.',
                        'sort_order' => 2,
                    ],
                ],
            ],
            [
                'category_id' => $streaming->id,
                'name' => 'Netflix UHD',
                'slug' => 'netflix-uhd',
                'short_description' => 'Nonton film dan serial kualitas 4K Ultra HD + HDR dengan profil khusus 1 anggota 1 profil.',
                'description' => 'Nikmati tayangan Netflix resolusi 4K Ultra HD di Smart TV, laptop, maupun smartphone. Setiap anggota mendapatkan jatah 1 profil khusus lengkap dengan PIN pengaman agar riwayat tontonan tidak terganggu.',
                'usage_guide' => "1. Setelah grup berstatus ACTIVE, buka menu Pesanan Saya lalu masuk ke Credential Vault.\n2. Salin email dan password akun Netflix yang terenkripsi aman.\n3. Login ke aplikasi Netflix dan pilih profil sesuai nomor label profil yang tertera pada pesananmu.\n4. Dilarang mengubah password akun atau masuk ke profil anggota lain.",
                'publish_status' => ProductStatus::PUBLISHED,
                'meta_title' => 'Patungan Netflix UHD 4K 1 Profil 1 User — Barengan.id',
                'meta_description' => 'Patungan Netflix Ultra HD 4K aman dengan pembagian 1 profil per anggota dan Credential Vault terenkripsi.',
                'reviewed_by' => $reviewerId,
                'plans' => [
                    [
                        'name' => '1 Bulan',
                        'duration_days' => 30,
                        'capacity' => 4,
                        'price_per_slot' => 45000.00,
                        'open_duration_hours' => 72,
                        'access_type' => AccessType::SHARED_LOGIN,
                        'is_active' => true,
                    ],
                ],
                'faqs' => [
                    [
                        'question' => 'Apakah masing-masing anggota mendapat profil sendiri?',
                        'answer' => 'Ya. Kapasitas grup dibatasi 4 slot sesuai jumlah profil utama sehingga setiap anggota mendapat 1 profil khusus.',
                        'sort_order' => 1,
                    ],
                    [
                        'question' => 'Bagaimana jika ada anggota yang mengganti password akun?',
                        'answer' => 'Segera buat tiket di menu Komplain. Admin akan memulihkan akun, merotasi password di Credential Vault, dan menindak akun pelanggar.',
                        'sort_order' => 2,
                    ],
                ],
            ],
            [
                'category_id' => $desain->id,
                'name' => 'CapCut Pro',
                'slug' => 'capcut-pro',
                'short_description' => 'Buka seluruh efek, transisi, auto-caption, dan ekspor 4K tanpa watermark di CapCut Pro.',
                'description' => 'Tingkatkan kualitas editing video reels, TikTok, dan YouTube menggunakan CapCut Pro. Mendukung login di desktop maupun mobile dengan akses penuh ke seluruh fitur AI dan aset efek Pro.',
                'usage_guide' => "1. Setelah grup berstatus ACTIVE, buka Credential Vault pada halaman detail pesanan.\n2. Gunakan email dan password yang tersedia untuk masuk ke aplikasi CapCut Desktop atau Mobile.\n3. Simpan proyek video di penyimpanan lokal perangkat masing-masing.\n4. Dilarang mengubah kata sandi atau pengaturan keamanan akun.",
                'publish_status' => ProductStatus::PUBLISHED,
                'meta_title' => 'Patungan CapCut Pro Murah Desktop & Mobile — Barengan.id',
                'meta_description' => 'Gabung patungan CapCut Pro 4 slot resmi. Akses seluruh efek Pro dan fitur AI tanpa watermark.',
                'reviewed_by' => $reviewerId,
                'plans' => [
                    [
                        'name' => '1 Bulan',
                        'duration_days' => 30,
                        'capacity' => 4,
                        'price_per_slot' => 22000.00,
                        'open_duration_hours' => 72,
                        'access_type' => AccessType::SHARED_LOGIN,
                        'is_active' => true,
                    ],
                ],
                'faqs' => [
                    [
                        'question' => 'Apakah CapCut Pro bisa dipakai di laptop dan HP?',
                        'answer' => 'Bisa, akun mendukung penggunaan pada perangkat desktop maupun aplikasi mobile sesuai batas perangkat aktif.',
                        'sort_order' => 1,
                    ],
                    [
                        'question' => 'Kapan masa aktif 30 hari mulai dihitung?',
                        'answer' => 'Masa aktif baru mulai dihitung sejak kuota grup penuh dan kredensial resmi diterbitkan admin (status ACTIVE), bukan saat kamu transfer.',
                        'sort_order' => 2,
                    ],
                ],
            ],
        ];

        foreach ($catalog as $item) {
            $plans = $item['plans'];
            $faqs = $item['faqs'];
            unset($item['plans'], $item['faqs']);

            $product = Product::updateOrCreate(
                ['slug' => $item['slug']],
                $item
            );

            foreach ($plans as $planData) {
                Plan::updateOrCreate(
                    [
                        'product_id' => $product->id,
                        'name' => $planData['name'],
                    ],
                    $planData
                );
            }

            foreach ($faqs as $faqData) {
                Faq::updateOrCreate(
                    [
                        'product_id' => $product->id,
                        'question' => $faqData['question'],
                    ],
                    $faqData
                );
            }
        }

        // FAQ Kebijakan Umum Platform (product_id = null)
        $generalFaqs = [
            [
                'question' => 'Bagaimana jika kuota grup tidak terpenuhi hingga batas waktu habis?',
                'answer' => 'Sistem otomatis mengembalikan dana 100% tanpa potongan ke Saldo Dompet Barengan.id milikmu. Saldo dapat langsung digunakan untuk bergabung ke grup atau produk lainnya.',
                'sort_order' => 1,
            ],
            [
                'question' => 'Apakah saldo dompet Barengan.id bisa dicairkan (withdraw) ke rekening bank?',
                'answer' => 'Tidak. Saldo dompet berfungsi sebagai kredit belanja (store credit) di dalam platform Barengan.id dan tidak mendukung fitur penarikan tunai ke rekening bank.',
                'sort_order' => 2,
            ],
            [
                'question' => 'Berapa lama batas waktu pembayaran setelah saya melakukan checkout?',
                'answer' => 'Slot akan dikunci khusus untukmu selama 30 menit (atau mengikuti sisa waktu grup jika kurang dari 30 menit). Pastikan mengunggah bukti transfer sebelum timer habis.',
                'sort_order' => 3,
            ],
        ];

        foreach ($generalFaqs as $faq) {
            Faq::updateOrCreate(
                [
                    'product_id' => null,
                    'question' => $faq['question'],
                ],
                $faq
            );
        }
    }
}