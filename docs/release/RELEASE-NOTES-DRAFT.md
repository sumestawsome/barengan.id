# Barengan.id v1.0.0-uas — Final Academic Release (DRAFT)

> **Status:** FINAL RELEASE NOTES DRAFT — Siap diterbitkan bersama tag `v1.0.0-uas` setelah Project Leader melakukan merge `dev → main`.

## Ringkasan Proyek
**Barengan.id** adalah platform *Reservation-Based Group Buying* untuk layanan langganan digital berbasis **React 19 + Vite 8 + Tailwind CSS 4** dan **Laravel 13 + Sanctum + MySQL 8**, dikembangkan sebagai proyek UAS Teknologi Web.

## Fitur Utama
- **Frontpage Customer:** Katalog produk & paket dengan sisa slot real-time, detail produk & FAQ, pengajuan grup baru (`DRAFT`) & bergabung grup (`OPEN`), *guest checkout interception* (Zustand), pembayaran Transfer Bank / Saldo Dompet instan, countdown berbasis `server_time`, unggah & revisi bukti bayar, riwayat dompet & top-up, **Credential Vault** (`gcTime: 0`), serta tiket komplain.
- **Backpage Admin:** Dashboard ringkasan & alert SLA, manajemen master data (Kategori, Produk + upload thumbnail, Paket, FAQ), antrean verifikasi bukti pembayaran & top-up (FIFO + deteksi `DUPLICATE_HASH`), manajemen grup & provisioning (`SHARED_LOGIN` / `INVITE`), penanganan komplain, dan Audit Log read-only.
- **Integrasi AI:** Customer AI Chatbot (*grounded* ke katalog & FAQ) dan Admin AI Product & SEO Generator (teks + *Web Speech API*, *human-in-the-loop*, filter *forbidden keys*, fallback `FakeAiClient`).

## Integritas Transaksi, Keamanan & Performa
- Penguncian slot atomik (`SELECT ... FOR UPDATE`), 4 state machine terpisah, *stored generated columns* (`draft_key`, `active_slot_key`), dan 7 Cron Scheduler + `LazyDeadlineEvaluation`.
- **Phase 01 Security Hotfix:** proteksi `idempotency_key` lintas akun & mismatch payload (`409`), *terminal state & deadline guards* (termasuk SLA 48 jam & `CLOSING` grace), *mutual exclusion* aktivasi vs refund, dan persistensi audit `SELF_APPROVE_BLOCKED` top-up (`403`).
- **Optimasi Katalog N+1:** agregasi `withCount` berbasis `DatabaseSlotCounter::LOCKING_STATUSES` menjaga jumlah query katalog & availability konstan `O(1)` (`5` query list/detail, `4` query availability).

## Instalasi & Demo Mode
Lihat [README.md](../../README.md), [INSTALLATION-GUIDE.md](INSTALLATION-GUIDE.md), dan [UAS-DEMO-GUIDE.md](UAS-DEMO-GUIDE.md).

## Ringkasan Pengujian (Final Release Gate)
- **L-08B & Final Release Gate:** Full PHPUnit SQLite `41/41 PASS`, Full PHPUnit MySQL `41/41 PASS`, Multi-Process MySQL Concurrency `3/3 PASS`, 7 Scheduled Commands `7/7 PASS`, 8 Skenario Demo Wajib terverifikasi pada DB terisolasi, ESLint `0` errors, Vite build `PASS` (`2359` modules), serta Playwright browser verification (Dynamic SEO, page-2 admin edit, 2-account session isolation, mobile `390px` `0` overflow).

## Kontribusi Tim
- **Leader (Agus):** Arsitektur, UI Kit, 2 Modul AI, QA L-07, Security Hotfix, Release Engineering.
- **BE-1 (SeputraUtama):** Auth, Master CRUD, Public Catalog & Availability, N+1, Audit Log, Postman BE-1.
- **BE-2 (LesmanaBren):** Group Lifecycle, Checkout Lock, Verification, Wallet, Refund, Vault AES-256, 7 Cron, Postman BE-2.
- **FE-1 (Dina):** Seluruh halaman & alur Frontpage Customer.
- **FE-2 (Lauren):** Seluruh halaman & alur Backpage Admin.

## Keterbatasan Diketahui & Disclaimer Akademik
- Seluruh fitur kontrak inti & stabilisasi (`correct-approval` dual-admin, ledger `ADJUSTMENT` BCMath, rekonsiliasi *late transfer* idempoten lintas order, `GET /groups/{id}`, Dynamic SEO + `robots.txt`, serta isolasi sesi frontend) telah selesai dan terverifikasi.
- Seluruh data pembayaran dan kredensial akun bersifat fiktif untuk kebutuhan simulasi akademik UAS.
