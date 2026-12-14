# Barengan.id v1.0.0-uas — Final Academic Release (DRAFT)

> **Status:** DRAFT RELEASE NOTES — Tag `v1.0.0-uas` **belum dibuat** dan rilis final menunggu selesainya Phase 02–07 serta persetujuan Gate L-08B oleh Project Leader.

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

## Ringkasan Pengujian *(Placeholder Final Gate L-08B)*
- Release Candidate `4695334` (L-08A): PHPUnit SQLite `36/36 PASS` (`330` assertions), PHPUnit MySQL `36/36 PASS` (`330` assertions), ESLint `0` errors, Vite build `PASS`.
- Final Release `main` (L-08B): `[PENDING FINAL EXECUTION AFTER PHASE 02–07]`.

## Kontribusi Tim
- **Leader (Agus):** Arsitektur, UI Kit, 2 Modul AI, QA L-07, Security Hotfix, Release Engineering.
- **BE-1 (SeputraUtama):** Auth, Master CRUD, Public Catalog & Availability, N+1, Audit Log, Postman BE-1.
- **BE-2 (LesmanaBren):** Group Lifecycle, Checkout Lock, Verification, Wallet, Refund, Vault AES-256, 7 Cron, Postman BE-2.
- **FE-1 (Dina):** Seluruh halaman & alur Frontpage Customer.
- **FE-2 (Lauren):** Seluruh halaman & alur Backpage Admin.

## Keterbatasan Diketahui & Disclaimer Akademik
- Beberapa fitur penyempurnaan pasca-MVP/kontrak lanjutan (`correct-approval`, ledger `ADJUSTMENT`, rekonsiliasi *late transfer*, optimasi Dynamic SEO & polish visual) dijadwalkan pada Phase 02–07 sebelum tag final `v1.0.0-uas`.
- Seluruh data pembayaran dan kredensial akun bersifat fiktif untuk kebutuhan simulasi akademik UAS.
