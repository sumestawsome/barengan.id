# Barengan.id — Platform Patungan Akun Digital Berbasis Reservasi

**Barengan.id** (di bawah proyek akademik *Sumestawsome*) adalah aplikasi web full-stack **Reservation-Based Group Buying** untuk patungan layanan langganan digital (seperti Canva Pro Team, Netflix UHD, Spotify Family, dan lainnya) yang dibangun sebagai proyek **UAS Teknologi Web**.

---

## A. Gambaran Umum Proyek

- **Permasalahan:** Patungan akun digital secara manual lewat grup chat rawan *overselling* slot, bukti transfer palsu/duplikat, dana menggantung ketika kuota grup tidak terpenuhi, dan kebocoran kredensial akun.
- **Solusi (*Reservation-Based Group Buying*):**
  - Pelanggan memesan slot pada grup `OPEN` (atau mengajukan grup baru `DRAFT`) dengan penguncian baris basis data atomik (`SELECT ... FOR UPDATE`), timer tahan bayar (`hold_expires_at`), serta 4 siklus status terpisah (*Group* 8 status, *Order* 8 status, *Payment Proof* 3 status, *Wallet Transaction* 3 status).
  - Pembayaran dapat dilakukan melalui **Transfer Bank Manual** (unggah bukti ke disk privat + deteksi hash SHA-256) atau **Saldo Dompet** (debit ledger atomik instan).
  - Pengembalian dana otomatis 100% ke saldo dompet bersifat idempoten jika grup gagal penuh atau dibatalkan, disertai **Credential Vault** terenkripsi AES-256 di server.
- **Peran Pengguna (2 Role MVP, tanpa Superadmin):**
  - **Customer (Frontpage):** Menjelajahi katalog & FAQ, berkonsultasi dengan AI Chatbot, mengajukan/bergabung grup, checkout (Transfer Bank / Dompet), unggah/revisi bukti bayar, memantau dompet, membuka Credential Vault saat `ACTIVE`, dan mengirim tiket komplain.
  - **Admin (Backpage):** Mengelola master data (Kategori, Produk, Paket, FAQ) + AI Product & SEO Generator, memverifikasi bukti pembayaran & top-up (antrean FIFO dengan proteksi anti *self-approve* HTTP 403), mengelola grup & provisioning (`SHARED_LOGIN` / `INVITE`), merespons komplain, serta memantau dashboard & audit log.

---

## B. Technology Stack (Aktual Terpasang)

| Lapisan | Teknologi | Versi Aktual (Manifest / Lock / Runtime) |
| :--- | :--- | :--- |
| **Frontend SPA** | React, Vite, Tailwind CSS | React `^19.3.1`, Vite `^8.4.0`, Tailwind CSS `^4.3.5` |
| **Frontend Routing & State** | React Router, Context API, Zustand, TanStack React Query, Axios | React Router `^7.18.7`, Zustand `^5.1.0`, TanStack Query `^5.108.4`, Axios `^1.21.1` |
| **Backend REST API** | Laravel, PHP, Laravel Sanctum | Laravel `^13.17` (`13.44.1`), PHP `^8.3` (`8.3.16`), Sanctum `^4.0` |
| **Database & ORM** | MySQL, Eloquent ORM | MySQL `8.4.3` (Laragon), Eloquent ORM (13 tabel domain + relasi penuh) |
| **Testing & Lint** | PHPUnit, ESLint | PHPUnit `^12.5.12`, ESLint `^10.15.0` |
| **Integrasi AI** | Backend AI Gateway (`AiClient` Contract) | `FakeAiClient` (default aman tanpa API key) & `LlmAiClient` (Gemini / OpenAI-compatible) |

> **Catatan Versi:** Dokumen spesifikasi awal (`docs/llmfix.md`) menyebut Laravel 12, sedangkan inisialisasi repository menggunakan **Laravel 13 (`^13.17`)** pada PHP 8.3. Seluruh arsitektur, kontrak API `/api/v1/*`, dan fitur tetap 100% kompatibel.

---

## C. Arsitektur Sistem

```mermaid
flowchart LR
    U["Customer / Admin Browser<br/>(React 19 + Vite SPA)"] -->|HTTPS / REST JSON + Bearer Token| API["Laravel 13 REST API<br/>(/api/v1/* + Sanctum + LazyDeadlineEvaluation)"]
    API --> CTRL["Controllers<br/>(Auth, Catalog, Checkout, Admin Ops, AI)"]
    CTRL --> SVC["Service Layer<br/>(Catalog, Checkout, Verification, Wallet, Refund, Vault, AI)"]
    SVC --> ORM["Eloquent ORM<br/>(13 Models + Locking)"]
    ORM --> DB[("MySQL 8.x<br/>(UTC + Generated Keys)")]
    SVC --> PRIV["Private Disk Storage<br/>(Payment Proofs + SHA-256)"]
    SVC --> PUB["Public Disk Storage<br/>(Product Thumbnails)"]
    SVC --> AI["AI Gateway<br/>(FakeAiClient / Gemini / OpenAI)"]
    CRON["7 Laravel Scheduled Commands<br/>(php artisan schedule:work)"] --> SVC
```

---

## D. Prasyarat Sistem (Requirements)

- **PHP** `>= 8.3` (ekstensi wajib: `bcmath`, `ctype`, `fileinfo`, `json`, `mbstring`, `openssl`, `pdo_mysql`, `pdo_sqlite`, `tokenizer`, `xml`)
- **Composer** `>= 2.7`
- **Node.js** `>= 20` & **npm** `>= 10`
- **MySQL** `>= 8.0` (mendukung *stored generated columns* & `CHECK` constraint; di Windows direkomendasikan **Laragon**)
- **Git**
- **Browser modern** (Chrome / Edge direkomendasikan untuk fitur *Web Speech API* pada AI Product Generator; input teks tetap tersedia sebagai fallback di seluruh browser)

---

## E. Panduan Instalasi Lokal (Fresh Clone)

> Panduan lengkap troubleshooting Windows/Laragon & Linux/macOS tersedia di [docs/release/INSTALLATION-GUIDE.md](docs/release/INSTALLATION-GUIDE.md).

### 1. Clone Repository
```bash
git clone https://github.com/sumestawsome/barengan.id.git
cd barengan.id
```

### 2. Setup Backend (Laravel)
```bash
cd backend
composer install
cp .env.example .env
```
*(Di Windows PowerShell: `Copy-Item .env.example .env`)*

Buat database MySQL kosong bernama `barengan_db`, sesuaikan `DB_*` pada `backend/.env`, lalu jalankan:
```bash
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
```

Jalankan server API dan Cron Scheduler (di 2 terminal terpisah):
```bash
# Terminal 1 — REST API Server (http://127.0.0.1:8000)
php artisan serve

# Terminal 2 — 7 Scheduled Commands (tiap 1 menit)
php artisan schedule:work
```

### 3. Setup Frontend (React + Vite)
```bash
cd ../frontend
npm ci
```
*(Atau `npm install` jika tidak menggunakan lockfile ketat.)*

Opsional — buat `frontend/.env` jika alamat API berbeda dari default `http://localhost:8000/api/v1`:
```env
VITE_API_URL=http://127.0.0.1:8000/api/v1
```

Jalankan server pengembangan:
```bash
npm run dev
```
Buka aplikasi di `http://localhost:5173`.

---

## F. Variabel Environment (Aktual dari `config/`)

| Variabel | Lokasi | Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `APP_URL` | `backend/.env` | `http://localhost:8000` | URL dasar backend Laravel (pembentukan URL thumbnail publik) |
| `APP_TIMEZONE` | `backend/.env` | `UTC` | Wajib `UTC` agar perhitungan countdown & deadline konsisten |
| `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | `backend/.env` | `mysql` / `127.0.0.1` / `3306` / `barengan_db` | Koneksi database MySQL lokal |
| `CORS` (`allowed_origins`) | `backend/config/cors.php` | `http://localhost:5173`, `http://127.0.0.1:5173` | Origin frontend Vite yang diizinkan |
| `VITE_API_URL` | `frontend/.env` | `http://localhost:8000/api/v1` | Base URL Axios di `frontend/src/lib/apiClient.js` |
| `AI_DRIVER` | `backend/.env` | `fake` | `fake` (aman tanpa API key) atau `llm` (provider LLM nyata) |
| `AI_PROVIDER` | `backend/.env` | `gemini` | `gemini` atau `openai` (OpenAI-compatible endpoint) |
| `AI_API_KEY` | `backend/.env` | *(kosong)* | API key rahasia — **hanya disimpan di backend**, jangan pernah ditaruh di `frontend/.env` |
| `AI_MODEL` | `backend/.env` | `gemini-2.5-flash` | Nama model LLM saat `AI_DRIVER=llm` |
| `AI_BASE_URL` | `backend/.env` | `https://generativelanguage.googleapis.com/v1beta` | Endpoint dasar provider LLM |
| `AI_TIMEOUT_SECONDS` | `backend/.env` | `15` | Batas waktu HTTP request ke provider AI (detik) |
| `BARENGAN_DEMO_MODE` | `backend/.env` | `false` | `true` memendekkan timer bisnis ke skala menit untuk demo UAS |
| `BARENGAN_HOLD_MINUTES` | `backend/.env` | `30` (`2` saat demo) | Durasi tahan slot pembayaran |
| `BARENGAN_GROUP_OPEN_HOURS` | `backend/.env` | `72` (`0.08` saat demo) | Durasi pengumpulan peserta grup `OPEN` |
| `BARENGAN_REVISION_HOURS` | `backend/.env` | `2` (`0.03` saat demo) | Batas waktu revisi bukti bayar |
| `BARENGAN_MAX_REJECTIONS` | `backend/.env` | `3` | Maksimal penolakan bukti bayar |
| `BARENGAN_CLOSING_GRACE_HOURS` | `backend/.env` | `12` (`0.03` saat demo) | Masa tenggang verifikasi `CLOSING` |
| `BARENGAN_CREDENTIAL_SLA_TARGET_HOURS` | `backend/.env` | `24` (`0.03` saat demo) | Target SLA penyediaan kredensial |
| `BARENGAN_CREDENTIAL_SLA_HARD_HOURS` | `backend/.env` | `48` (`0.07` saat demo) | Batas keras SLA kredensial sebelum auto-cancel |

---

## G. Akun Demo Fiktif (`UserSeeder` & `DemoScenarioSeeder`)

Seluruh akun berikut adalah **akun simulasi fiktif untuk demo akademik** dengan password default `password123`:

| Role | Email | Password | Saldo Awal (`UserSeeder` / `DemoScenarioSeeder`) | Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `admin@barengan.id` | `password123` | `Rp 0` | Verifikasi, provisioning, master CRUD, AI Generator, Skenario 8 self-approve |
| **Admin 2** | `admin2@barengan.id` | `password123` | `Rp 0` *(khusus `DemoScenarioSeeder`)* | Admin kedua untuk verifikasi silang & pengujian anti *self-approve* |
| **Customer 1** | `budi@barengan.id` | `password123` | `Rp 500.000` | Checkout wallet instan, perebutan slot, Credential Vault |
| **Customer 2** | `siti@barengan.id` | `password123` | `Rp 0` / `Rp 300.000` | Perebutan slot terakhir, upload/revisi bukti bayar |
| **Customer 3 & 4** | `andi@barengan.id`, `rina@barengan.id` | `password123` | `Rp 150.000` *(khusus `DemoScenarioSeeder`)* | Peserta pendukung skenario `CLOSING` & `EXPIRED` auto-refund |

---

## H. Mode Demo & Gladi Resik 8 Skenario Wajib

> **PERINGATAN:** `DemoScenarioSeeder` secara otomatis memblokir eksekusi pada `production` maupun database utama `barengan_db`. Gunakan selalu database demo terisolasi (misal `barengan_demo`).

1. Ubah `DB_DATABASE=barengan_demo` dan `BARENGAN_DEMO_MODE=true` pada `backend/.env`.
2. Jalankan migrasi & seeder demo:
   ```bash
   php artisan migrate:fresh --seed --seeder=DemoScenarioSeeder
   ```
3. Jalankan `php artisan serve` dan `php artisan schedule:work`.
4. Ikuti panduan langkah per langkah 8 skenario demo di [docs/release/UAS-DEMO-GUIDE.md](docs/release/UAS-DEMO-GUIDE.md).
5. Setelah selesai demo, kembalikan `BARENGAN_DEMO_MODE=false` dan arahkan kembali `DB_DATABASE` ke database lokal normal.

---

## I. Fitur AI & Guardrails

1. **Customer AI Chatbot (`POST /api/v1/ai/chat`):** Membantu pelanggan mencari paket dan memahami aturan Barengan.id menggunakan konteks real-time dari katalog terpublikasi, `SlotCounter`, dan tabel `faqs` (`ChatContextBuilder`).
2. **Admin AI Product & SEO Generator (`POST /api/v1/admin/ai/product-draft`):** Mendukung input teks dan suara (*Web Speech API* dengan fallback teks) untuk menghasilkan draft judul, slug, deskripsi, panduan penggunaan, FAQ, dan meta SEO.
3. **Human-in-the-Loop & Keamanan AI:**
   - API key hanya tersimpan di backend; default `AI_DRIVER=fake` memakai `FakeAiClient` sehingga demo tetap berjalan stabil tanpa API key eksternal.
   - AI **dilarang** mengarang harga/stok, **dilarang** membaca data privat/vault customer, **dilarang** mengisi otomatis harga/kapasitas/durasi/`access_type` (`ProductDraftService` menyaring *forbidden keys*), dan **tidak pernah** menyimpan atau mempublikasikan produk tanpa persetujuan manual admin.

---

## J. Dokumentasi API & Kontrak

- **Spesifikasi Arsitektur (SSOT):** [docs/llmfix.md](docs/llmfix.md)
- **Entity Relationship Diagram (13 Tabel):** [docs/erd.md](docs/erd.md)
- **Kontrak REST API:** [docs/api-contract.md](docs/api-contract.md)
- **Design System (Clean Flat & Friendly Rounded):** [docs/revisidesainsistem.md](docs/revisidesainsistem.md)
- **Postman Collection BE-1 (Auth, Catalog & Admin Master):** [docs/postman/be1-auth-master.postman_collection.json](docs/postman/be1-auth-master.postman_collection.json)
- **Postman Collection BE-2 (Transactions, Wallet, Provisioning & Vault):** [docs/postman/be2-transaction.postman_collection.json](docs/postman/be2-transaction.postman_collection.json)
- **Postman Collection Konsolidasi Release Candidate (BE-1 + BE-2 + AI):** [docs/postman/barengan-uas.postman_collection.json](docs/postman/barengan-uas.postman_collection.json)
- **Postman Environment Template Lokal (Tanpa Rahasia):** [docs/postman/barengan-local.postman_environment.json](docs/postman/barengan-local.postman_environment.json)

---

## K. Panduan Pengujian

> **PERINGATAN:** Pengujian PHPUnit pada MySQL menggunakan `RefreshDatabase` yang mereset isi tabel. **Selalu** arahkan ke database testing terisolasi (misal `barengan_test`), **JANGAN PERNAH** ke `barengan_db`!

```bash
# 1. Backend PHPUnit (SQLite in-memory default — aman)
cd backend
php vendor/bin/phpunit

# 2. Backend PHPUnit (MySQL terisolasi — contoh PowerShell)
$env:DB_CONNECTION="mysql"; $env:DB_DATABASE="barengan_test"; php vendor/bin/phpunit

# 3. Frontend ESLint & Production Build
cd ../frontend
npm run lint
npm run build
```

---

## L. Kontribusi Tim

| Peran | Anggota | Fokus Utama |
| :--- | :--- | :--- |
| **Project Leader** | Agus (`LEADER`) | Kontrak ERD/API & `llmfix.md`, Base Laravel & React UI Kit, Modul AI Chatbot & AI Product Generator, QA 8 Skenario Demo (`DemoScenarioSeeder`), Security Hotfix Phase 01, Integrasi & Release |
| **Backend 1 (`BE-1`)** | SeputraUtama | Auth Sanctum, `EnsureRole`, `DatabaseAuditLogger`, Public Catalog & Availability API, Admin Master CRUD, Complaints, Dashboard Summary, Optimasi N+1, Postman BE-1 |
| **Backend 2 (`BE-2`)** | LesmanaBren | Group Lifecycle, Atomic Checkout & Pessimistic Locking, Payment Proof Privat (SHA-256), Verifikasi Anti Self-Approve, Wallet Ledger, Idempotent Refund, Credential Vault AES-256, 7 Cron Scheduler & `LazyDeadlineEvaluation`, Postman BE-2 |
| **Frontend 1 (`FE-1`)** | Dina | Frontpage Customer (`CatalogPage`, `ProductDetailPage`, `CheckoutPage` + Guest Interception Zustand, `PaymentPage` + `CountdownContext`, `OrdersPage`, `WalletPage`, `VaultPage` `gcTime: 0`, `ComplaintsPage`), Responsif Mobile |
| **Frontend 2 (`FE-2`)** | Lauren | Backpage Admin (`AdminDashboardPage`, Master CRUD Categories/Products/Plans/FAQs, `AdminVerificationPage` & `AdminTopupVerificationPage` FIFO, `AdminGroupsPage` & `AdminGroupDetailPage` Provisioning, Complaints & Audit Logs, Integrasi AI Generator) |

---

## M. Disclaimer Akademik

Proyek **Barengan.id** dikembangkan semata-mata untuk memenuhi tugas **Ujian Akhir Semester (UAS) mata kuliah Teknologi Web**. Seluruh transaksi pembayaran, rekening bank, bukti transfer, dan kredensial layanan digital yang digunakan selama pengembangan maupun demonstrasi adalah **data simulasi fiktif**. Proyek ini tidak menggunakan akun layanan premium nyata dan tidak berafiliasi dengan merek dagang pihak ketiga mana pun. Penggunaan pada lingkungan komersial nyata memerlukan peninjauan mendalam terhadap kepatuhan hukum, *terms of service* vendor, keamanan infrastruktur, dan regulasi transaksi elektronik.
