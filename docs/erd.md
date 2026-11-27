# Barengan.id — Entity Relationship Diagram (ERD) & Kontrak Skema MySQL
**Versi:** 1.0.0 (Final Locked Pre-Fork Contract) | **Engine:** MySQL 8.0+ InnoDB | **Charset:** `utf8mb4_unicode_ci` | **Timezone DB:** UTC (`+00:00`)

Dokumen ini adalah kontrak baku skema basis data untuk **BE-1**, **BE-2**, dan **Leader**. Seluruh nama tabel, urutan timestamp migration, tipe kolom, nilai ENUM, *generated column*, *unique constraint*, dan relasi ORM **wajib diikuti 100% tanpa modifikasi sepihak**.

---

## 1. Urutan Wajib Timestamp Migration (Anti-Error Foreign Key)
BE-1 dan BE-2 wajib menggunakan nomor urut prefix timestamp di bawah ini agar ketika `php artisan migrate:fresh --seed` dijalankan, seluruh *Foreign Key* terbentuk tanpa kegagalan urutan:

| Urutan | Nama File Migration | Pemilik | Tabel Target | Catatan Kunci |
|:--:|:---|:---:|:---|:---|
| 0 | `0001_01_01_000000_create_users_table.php` | `[LEADER]` | `users` | Termasuk `phone`, `role`, `balance` (`>= 0`) |
| 1 | `2026_12_01_000001_create_audit_logs_table.php` | `[BE-1]` | `audit_logs` | FK ke `users` |
| 2 | `2026_12_01_000002_create_categories_table.php` | `[BE-1]` | `categories` | Master kategori |
| 3 | `2026_12_01_000003_create_products_table.php` | `[BE-1]` | `products` | FK ke `categories`, `users` (`reviewed_by`) |
| 4 | `2026_12_01_000004_create_plans_table.php` | `[BE-1]` | `plans` | FK ke `products` |
| 5 | `2026_12_01_000005_create_faqs_table.php` | `[BE-1]` | `faqs` | FK nullable ke `products` |
| 6 | `2026_12_01_000006_create_groups_table.php` | `[BE-2]` | `groups` | FK ke `plans`, `users`; generated col `draft_key` |
| 7 | `2026_12_01_000007_create_orders_table.php` | `[BE-2]` | `orders` | FK ke `groups`, `users`; generated col `active_slot_key` |
| 8 | `2026_12_01_000008_create_wallet_transactions_table.php` | `[BE-2]` | `wallet_transactions` | FK ke `users`, `orders` (nullable); `idempotency_key` UNIQUE |
| 9 | `2026_12_01_000009_create_payment_proofs_table.php` | `[BE-2]` | `payment_proofs` | Dual-FK nullable (`order_id`, `wallet_transaction_id`), `file_hash` |
| 10 | `2026_12_01_000010_create_credentials_table.php` | `[BE-2]` | `credentials` | FK 1-to-1 ke `groups`, `users` (`updated_by`) |
| 11 | `2026_12_01_000011_create_credential_access_logs_table.php` | `[BE-2]` | `credential_access_logs` | FK ke `credentials`, `users`, `orders` |
| 12 | `2026_12_01_000012_create_complaints_table.php` | `[BE-1]` | `complaints` | FK ke `users`, `groups`, `orders` (diletakkan terakhir!) |

---

## 2. Diagram ERD (Mermaid `erDiagram`)

```mermaid
erDiagram
    users ||--o{ audit_logs : "melakukan aksi"
    users ||--o{ products : "mereview (admin)"
    users ||--o{ groups : "membuat (creator)"
    users ||--o{ orders : "memiliki"
    users ||--o{ wallet_transactions : "memiliki mutasi"
    users ||--o{ payment_proofs : "mengunggah"
    users ||--o{ credential_access_logs : "mengakses vault"
    users ||--o{ complaints : "melapor"

    categories ||--o{ products : "mengelompokkan"
    products ||--o{ plans : "memiliki paket"
    products ||--o{ faqs : "memiliki faq"
    plans ||--o{ groups : "membuka grup"

    groups ||--o{ orders : "menampung slot"
    groups ||--o| credentials : "memiliki 1 vault"
    groups ||--o{ complaints : "terkait komplain"

    orders ||--o{ payment_proofs : "bukti bayar order"
    orders ||--o{ wallet_transactions : "debit/refund"
    orders ||--o{ credential_access_logs : "jejak akses"
    orders ||--o{ complaints : "terkait order"

    wallet_transactions ||--o{ payment_proofs : "bukti top-up"
    credentials ||--o{ credential_access_logs : "mencatat akses"
```

---

## 3. Definisi Baku Seluruh Enum (Wajib Seragam BE & FE)

| Nama Enum PHP (`app/Enums/`) | Nilai String Baku | Digunakan Pada Tabel & Kolom |
|:---|:---|:---|
| `UserRole` | `customer`, `admin` | `users.role` |
| `ProductStatus` | `DRAFT`, `PUBLISHED` | `products.publish_status` |
| `AccessType` | `INVITE`, `SHARED_LOGIN` | `plans.access_type`, `groups.access_type_snapshot` |
| `GroupStatus` | `DRAFT`, `OPEN`, `CLOSING`, `WAITING_CREDENTIALS`, `ACTIVE`, `COMPLETED`, `EXPIRED`, `CANCELLED` | `groups.status` |
| `OrderStatus` | `AWAITING_PAYMENT`, `PENDING_VERIFICATION`, `REVISION_REQUIRED`, `PAID`, `ACTIVE`, `COMPLETED`, `CANCELLED`, `REFUNDED` | `orders.status` |
| `PaymentMethod` | `BANK_TRANSFER`, `WALLET` | `orders.payment_method` |
| `PaymentProofStatus` | `PENDING`, `APPROVED`, `REJECTED` | `payment_proofs.status` |
| `InviteStatus` | `PENDING`, `SENT`, `FAILED` | `orders.invite_status` |
| `WalletTransactionType` | `TOPUP`, `CHECKOUT_DEBIT`, `REFUND`, `PAYMENT_CREDIT`, `ADJUSTMENT` | `wallet_transactions.type` |
| `WalletTransactionStatus` | `PENDING`, `POSTED`, `REJECTED` | `wallet_transactions.status` |
| `WalletDirection` | `CREDIT`, `DEBIT` | `wallet_transactions.direction` |
| `ComplaintStatus` | `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED` | `complaints.status` |

---

## 4. Spesifikasi Kolom Eksak 13 Tabel MySQL

> **Konvensi Global:** Seluruh kolom nilai moneter/rupiah wajib menggunakan tipe `DECIMAL(12,2) UNSIGNED`. Seluruh timestamp disimpan dalam UTC.

### Tabel 0: `users` `[LEADER]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `name` | `VARCHAR(120)` | NO | — | — | Nama lengkap pengguna |
| `email` | `VARCHAR(150)` | NO | — | `UNIQUE` | Email login |
| `phone` | `VARCHAR(25)` | YES | `NULL` | — | Nomor WhatsApp aktif |
| `password` | `VARCHAR(255)` | NO | — | — | Bcrypt hash |
| `role` | `ENUM('customer','admin')` | NO | `'customer'` | `INDEX` | Hanya 2 role (tanpa Superadmin) |
| `balance` | `DECIMAL(12,2) UNSIGNED` | NO | `0.00` | `CHECK (balance >= 0)` | Ringkasan saldo dompet (cache ledger) |
| `email_verified_at` | `TIMESTAMP` | YES | `NULL` | — | Bawaan Laravel |
| `remember_token` | `VARCHAR(100)` | YES | `NULL` | — | Bawaan Laravel |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 1: `audit_logs` `[BE-1]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `user_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> users.id (NULL ON DELETE)` | Admin pelaku aksi (null jika sistem/cron) |
| `action` | `VARCHAR(100)` | NO | — | `INDEX` | Contoh: `APPROVE_PROOF`, `CANCEL_GROUP`, `SELF_APPROVE_BLOCKED` |
| `entity_type` | `VARCHAR(100)` | NO | — | `INDEX (entity_type, entity_id)` | Nama entitas: `order`, `group`, `product`, `wallet` |
| `entity_id` | `VARCHAR(50)` | NO | — | `INDEX (entity_type, entity_id)` | ID record terkait |
| `old_values` | `JSON` | YES | `NULL` | — | State sebelum perubahan |
| `new_values` | `JSON` | YES | `NULL` | — | State sesudah perubahan |
| `reason` | `TEXT` | YES | `NULL` | — | Alasan perubahan wajib pada aksi sensitif |
| `ip_address` | `VARCHAR(45)` | YES | `NULL` | — | IPv4 / IPv6 request |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `INDEX` | Read-only (tidak perlu `updated_at`) |

---

### Tabel 2: `categories` `[BE-1]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `name` | `VARCHAR(100)` | NO | — | — | Nama kategori (Desain, Streaming, Musik, AI Tools) |
| `slug` | `VARCHAR(120)` | NO | — | `UNIQUE` | Slug URL kategori |
| `icon` | `VARCHAR(100)` | YES | `NULL` | — | Nama ikon Lucide opsional |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 3: `products` `[BE-1]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `category_id` | `BIGINT UNSIGNED` | NO | — | `FK -> categories.id` | Kategori produk |
| `name` | `VARCHAR(150)` | NO | — | — | Nama produk (misal: Canva Pro Team) |
| `slug` | `VARCHAR(170)` | NO | — | `UNIQUE` | Slug URL untuk Dynamic SEO |
| `thumbnail_path` | `VARCHAR(255)` | YES | `NULL` | — | Path relatif pada disk `public` |
| `short_description` | `VARCHAR(255)` | NO | — | — | Ringkasan kartu katalog |
| `description` | `LONGTEXT` | NO | — | — | Deskripsi lengkap (Markdown/teks) |
| `usage_guide` | `LONGTEXT` | YES | `NULL` | — | Panduan cara akses produk oleh anggota |
| `publish_status` | `ENUM('DRAFT','PUBLISHED')` | NO | `'DRAFT'` | `INDEX` | Output AI wajib `DRAFT` |
| `meta_title` | `VARCHAR(160)` | YES | `NULL` | — | Dynamic SEO Title |
| `meta_description` | `VARCHAR(300)` | YES | `NULL` | — | Dynamic SEO Meta Description |
| `reviewed_by` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> users.id` | Admin yang menyetujui publikasi |
| `deleted_at` | `TIMESTAMP` | YES | `NULL` | — | Soft delete (produk dengan grup aktif tidak boleh hard-delete) |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 4: `plans` `[BE-1]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `product_id` | `BIGINT UNSIGNED` | NO | — | `FK -> products.id (CASCADE)` | Produk induk |
| `name` | `VARCHAR(100)` | NO | — | — | Nama durasi (misal: `1 Bulan`, `3 Bulan`) |
| `duration_days` | `INT UNSIGNED` | NO | — | — | Durasi masa aktif langganan (hari) |
| `capacity` | `INT UNSIGNED` | NO | — | — | Kapasitas total slot per grup |
| `price_per_slot` | `DECIMAL(12,2) UNSIGNED` | NO | — | — | Harga per 1 slot dalam IDR |
| `open_duration_hours` | `INT UNSIGNED` | NO | `72` | — | Batas waktu kumpul grup (default 72 jam = 3 hari) |
| `access_type` | `ENUM('INVITE','SHARED_LOGIN')` | NO | — | — | Menentukan alur checkout & Credential Vault |
| `is_active` | `BOOLEAN` | NO | `1` | `INDEX` | Penonaktifan penjualan paket baru |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 5: `faqs` `[BE-1]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `product_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> products.id (CASCADE)` | `NULL` untuk FAQ aturan umum platform; terisi untuk FAQ spesifik produk |
| `question` | `VARCHAR(255)` | NO | — | — | Pertanyaan resmi |
| `answer` | `TEXT` | NO | — | — | Jawaban resmi (sumber utama AI Chatbot) |
| `sort_order` | `INT UNSIGNED` | NO | `0` | — | Urutan tampilan |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 6: `groups` `[BE-2]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `code` | `VARCHAR(30)` | NO | — | `UNIQUE` | Kode grup publik, misal `GRP-CNV-001` |
| `plan_id` | `BIGINT UNSIGNED` | NO | — | `FK -> plans.id` | Paket acuan grup |
| `creator_user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users.id` | User pemohon (atau admin jika dibuat admin) |
| `status` | `ENUM('DRAFT','OPEN','CLOSING','WAITING_CREDENTIALS','ACTIVE','COMPLETED','EXPIRED','CANCELLED')` | NO | `'DRAFT'` | `INDEX (status, expires_at)` | 8 status grup |
| `draft_key` | `VARCHAR(100)` | YES | `NULL` | `GENERATED STORED UNIQUE` | `IF(status = 'DRAFT', CONCAT(creator_user_id, ':', plan_id), NULL)` |
| `price_snapshot` | `DECIMAL(12,2) UNSIGNED` | NO | — | — | Kunci harga per slot saat grup dibuat |
| `capacity_snapshot` | `INT UNSIGNED` | NO | — | — | Kunci kapasitas saat grup dibuat |
| `duration_days_snapshot` | `INT UNSIGNED` | NO | — | — | Kunci durasi hari saat grup dibuat |
| `access_type_snapshot` | `ENUM('INVITE','SHARED_LOGIN')` | NO | — | — | Kunci tipe akses saat grup dibuat |
| `opened_at` | `TIMESTAMP` | YES | `NULL` | — | Waktu berubah ke `OPEN` |
| `expires_at` | `TIMESTAMP` | YES | `NULL` | `INDEX` | Batas waktu pengumpulan peserta |
| `grace_ends_at` | `TIMESTAMP` | YES | `NULL` | `INDEX (status, grace_ends_at)` | Batas masa tenggang `CLOSING` (+12 jam) |
| `full_at` | `TIMESTAMP` | YES | `NULL` | — | Waktu seluruh slot terbayar `PAID` |
| `credential_due_at` | `TIMESTAMP` | YES | `NULL` | `INDEX` | Batas keras 48 jam pengisian akses |
| `starts_at` | `TIMESTAMP` | YES | `NULL` | — | Mulai dihitung saat `ACTIVE` |
| `ends_at` | `TIMESTAMP` | YES | `NULL` | `INDEX` | Batas akhir masa langganan |
| `cancel_reason` | `VARCHAR(255)` | YES | `NULL` | — | Alasan wajib jika dibatalkan |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 7: `orders` `[BE-2]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `order_code` | `VARCHAR(35)` | NO | — | `UNIQUE` | Kode invoice unik, misal `ORD-20261128-0001` |
| `group_id` | `BIGINT UNSIGNED` | NO | — | `FK -> groups.id` | Grup patungan tujuan |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users.id` | Pemilik pesanan |
| `status` | `ENUM('AWAITING_PAYMENT','PENDING_VERIFICATION','REVISION_REQUIRED','PAID','ACTIVE','COMPLETED','CANCELLED','REFUNDED')` | NO | `'AWAITING_PAYMENT'` | `INDEX (group_id, status)` | 8 status order |
| `active_slot_key` | `VARCHAR(100)` | YES | `NULL` | `GENERATED STORED UNIQUE` | `IF(status IN ('AWAITING_PAYMENT','PENDING_VERIFICATION','REVISION_REQUIRED','PAID','ACTIVE'), CONCAT(group_id, ':', user_id), NULL)` |
| `payment_method` | `ENUM('BANK_TRANSFER','WALLET')` | NO | — | — | Metode pembayaran tunggal (tanpa split payment) |
| `price_snapshot` | `DECIMAL(12,2) UNSIGNED` | NO | — | — | Harga order terkunci saat checkout |
| `idempotency_key` | `VARCHAR(100)` | NO | — | `UNIQUE` | Anti double-click checkout dari frontend |
| `hold_expires_at` | `TIMESTAMP` | YES | `NULL` | `INDEX` | Batas hold 30 menit (dipangkas `expires_at`) |
| `revision_expires_at` | `TIMESTAMP` | YES | `NULL` | `INDEX` | Batas revisi 2 jam setelah reject |
| `rejection_count` | `TINYINT UNSIGNED` | NO | `0` | — | Maksimal 3 kali penolakan |
| `invite_email` | `VARCHAR(150)` | YES | `NULL` | — | Wajib diisi saat checkout jika `INVITE` |
| `invite_status` | `ENUM('PENDING','SENT','FAILED')` | YES | `NULL` | — | Status pengiriman undangan oleh admin |
| `profile_label` | `VARCHAR(80)` | YES | `NULL` | — | Label profil anggota jika `SHARED_LOGIN` (misal: `Profil 2`) |
| `terms_accepted_at` | `TIMESTAMP` | NO | — | — | Persetujuan aturan refund kredit saldo (no withdraw) |
| `paid_at` | `TIMESTAMP` | YES | `NULL` | — | Waktu verifikasi `PAID` |
| `cancel_reason` | `VARCHAR(255)` | YES | `NULL` | — | Alasan batal mandiri / timeout / reject final |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 8: `wallet_transactions` `[BE-2]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users.id` | Pemilik saldo |
| `order_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> orders.id` | Relasi ke order (null jika `TOPUP` / `ADJUSTMENT`) |
| `type` | `ENUM('TOPUP','CHECKOUT_DEBIT','REFUND','PAYMENT_CREDIT','ADJUSTMENT')` | NO | — | `INDEX` | 5 jenis mutasi ledger |
| `direction` | `ENUM('CREDIT','DEBIT')` | NO | — | — | Arah arus dana |
| `status` | `ENUM('PENDING','POSTED','REJECTED')` | NO | `'POSTED'` | `INDEX` | Hanya `PENDING` boleh berubah sekali ke `POSTED`/`REJECTED` |
| `amount` | `DECIMAL(12,2) UNSIGNED` | NO | — | — | Nominal mutasi selalu positif |
| `balance_after` | `DECIMAL(12,2) UNSIGNED` | NO | — | — | Saldo penutup setelah mutasi (`0` jika belum `POSTED`) |
| `idempotency_key` | `VARCHAR(120)` | NO | — | `UNIQUE` | Contoh: `refund:order:45`, `payment_credit:proof:12`, `topup:tx:uuid` |
| `note` | `VARCHAR(255)` | YES | `NULL` | — | Catatan deskriptif mutasi |
| `verified_by` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> users.id` | Admin pemverifikasi top-up / adjustment |
| `verified_at` | `TIMESTAMP` | YES | `NULL` | — | Waktu posting top-up |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 9: `payment_proofs` `[BE-2]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `order_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> orders.id (CASCADE)` | Terisi jika bukti pembayaran order (Dual-FK Nullable) |
| `wallet_transaction_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> wallet_transactions.id (CASCADE)` | Terisi jika bukti top-up saldo (Dual-FK Nullable) |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users.id` | Pengunggah bukti |
| `file_path` | `VARCHAR(255)` | NO | — | — | Path terproteksi di disk `private` |
| `file_hash` | `CHAR(64)` | NO | — | `INDEX` | SHA-256 hash berkas untuk deteksi duplikat |
| `is_duplicate_hash` | `BOOLEAN` | NO | `0` | — | Flag penanda badge `DUPLICATE_HASH` (peringatan admin, bukan penolak upload) |
| `amount_declared` | `DECIMAL(12,2) UNSIGNED` | NO | — | — | Nominal yang diklaim pengunggah |
| `amount_received` | `DECIMAL(12,2) UNSIGNED` | YES | `NULL` | — | Nominal riil mutasi bank yang dicatat admin |
| `status` | `ENUM('PENDING','APPROVED','REJECTED')` | NO | `'PENDING'` | `INDEX` | 3 status bukti bayar |
| `rejection_reason` | `VARCHAR(255)` | YES | `NULL` | — | Alasan penolakan baku dari admin |
| `reviewed_by` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> users.id` | Admin pemeriksa (wajib `!= user_id`) |
| `reviewed_at` | `TIMESTAMP` | YES | `NULL` | — | Waktu review |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 10: `credentials` `[BE-2]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `group_id` | `BIGINT UNSIGNED` | NO | — | `FK -> groups.id (CASCADE)`, `UNIQUE` | 1-to-1 khusus grup bertipe `SHARED_LOGIN` |
| `account_email` | `VARCHAR(255)` | NO | — | — | Email/username akun vendor bersama |
| `encrypted_password` | `TEXT` | NO | — | — | Hasil `Crypt::encryptString()` (AES-256) |
| `notes` | `TEXT` | YES | `NULL` | — | Catatan PIN profil atau instruksi login |
| `version` | `INT UNSIGNED` | NO | `1` | — | Bertambah setiap kali admin melakukan rotasi password |
| `updated_by` | `BIGINT UNSIGNED` | NO | — | `FK -> users.id` | Admin pengisi/pengubah terakhir |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |

---

### Tabel 11: `credential_access_logs` `[BE-2]`
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `credential_id` | `BIGINT UNSIGNED` | NO | — | `FK -> credentials.id (CASCADE)` | Kredensial yang dibuka |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users.id` | Customer yang meminta dekripsi server |
| `order_id` | `BIGINT UNSIGNED` | NO | — | `FK -> orders.id` | Order `ACTIVE` milik customer |
| `ip_address` | `VARCHAR(45)` | YES | `NULL` | — | IP pengakses |
| `user_agent` | `VARCHAR(255)` | YES | `NULL` | — | Informasi browser/device |
| `accessed_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `INDEX` | Timestamp akses UTC |

---

### Tabel 12: `complaints` `[BE-1]` *(Migration Urutan Terakhir `000012`)*
| Kolom | Tipe Data MySQL | Null | Default | Key / Constraint | Keterangan |
|:---|:---|:---:|:---|:---|:---|
| `id` | `BIGINT UNSIGNED` | NO | AUTO_INCREMENT | `PK` | Primary key |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users.id` | Pelapor |
| `group_id` | `BIGINT UNSIGNED` | NO | — | `FK -> groups.id` | Grup terkait masalah |
| `order_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> orders.id` | Order terkait (nullable untuk fleksibilitas laporan grup) |
| `subject` | `VARCHAR(150)` | NO | — | — | Judul masalah (misal: `Password Netflix Terganti`) |
| `description` | `TEXT` | NO | — | — | Penjelasan rinci |
| `status` | `ENUM('OPEN','IN_PROGRESS','RESOLVED','CLOSED')` | NO | `'OPEN'` | `INDEX` | Status penanganan tiket |
| `admin_reply` | `TEXT` | YES | `NULL` | — | Tanggapan resmi admin |
| `resolved_by` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> users.id` | Admin yang menangani |
| `resolved_at` | `TIMESTAMP` | YES | `NULL` | — | Waktu penyelesaian |
| `created_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
| `updated_at` | `TIMESTAMP` | YES | `NULL` | — | UTC |
