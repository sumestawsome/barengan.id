# Panduan Gladi Resik & 8 Skenario Demo Wajib UAS — Barengan.id

Dokumen ini menjadi *runbook* resmi demonstrasi 8 skenario wajib sesuai `docs/llmfix.md` dan `DemoScenarioSeeder.php`.

## Persiapan Sebelum Demo (Database Demo Terisolasi)
1. Pastikan MySQL aktif dan buat database khusus `barengan_demo` (JANGAN gunakan `barengan_db`).
2. Set pada `backend/.env`:
   - `DB_DATABASE=barengan_demo`
   - `BARENGAN_DEMO_MODE=true`
   - `AI_DRIVER=fake` (atau `llm` bila koneksi internet & API key siap)
3. Jalankan:
   ```bash
   cd backend
   php artisan migrate:fresh --seed --seeder=DemoScenarioSeeder
   php artisan serve --host=127.0.0.1 --port=8000
   php artisan schedule:work
   ```
4. Jalankan frontend di terminal terpisah:
   ```bash
   cd frontend
   npm run dev
   ```

## Matriks 8 Skenario Demo Wajib

| ID | Skenario | Akun Demo | Kondisi Awal (`DemoScenarioSeeder`) | Langkah Demo & Expected Result | Endpoint & File Utama | PJ & Durasi |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **DEMO-01** | **Last Slot Race** | `budi@barengan.id` & `siti@barengan.id` | Grup `GRP-DEMO-S1-RACE` (sisa 1 slot) | Buka 2 browser/incognito, klik checkout bersamaan → 1 sukses **`201 Created`**, 1 ditolak **`409 Conflict`**, 0 overselling di `orders`. | `POST /api/v1/checkout` (`CheckoutService::processAtomicCheckout`, `CheckoutPage.jsx`) | BE-2 + FE-1 (~2 mnt) |
| **DEMO-02** | **Instant Wallet Checkout** | `budi@barengan.id` (saldo Rp 500.000) | Grup `OPEN` tersedia | Pilih metode **Saldo Dompet**, centang syarat & ketentuan, checkout → order langsung **`PAID`**, saldo berkurang tepat, mutasi `CHECKOUT_DEBIT` tercatat di `wallet_transactions`. | `POST /api/v1/checkout`, `GET /api/v1/wallet` (`CheckoutService`, `WalletPage.jsx`) | BE-2 + FE-1 (~1.5 mnt) |
| **DEMO-03** | **Payment Rejection & Revision** | `siti@barengan.id` & `admin@barengan.id` | Order `AWAITING_PAYMENT` / `PENDING_VERIFICATION` | Customer unggah bukti → Admin klik **Reject** dengan alasan → order menjadi `REVISION_REQUIRED`, timer revisi tampil berbasis `server_time`, customer dapat unggah ulang. | `POST /orders/{id}/proof`, `POST /admin/verifications/{id}/reject` (`VerificationService::handleReject`, `PaymentPage.jsx`, `AdminVerificationPage.jsx`) | BE-2 + FE-1 + FE-2 (~2 mnt) |
| **DEMO-04** | **Hold Timeout & Slot Release** | `siti@barengan.id` | Order `AWAITING_PAYMENT` dengan `hold_expires_at` lewat | Biarkan hold habis / jalankan `php artisan barengan:expire-payment-holds` → order berubah `CANCELLED`, `active_slot_key = NULL`, slot kembali muncul di katalog/availability. | `ExpirePaymentHolds`, `LazyDeadlineEvaluation`, `GET /public/catalog/availability` | BE-2 + BE-1 (~1.5 mnt) |
| **DEMO-05** | **CLOSING Rescue** | `admin@barengan.id` | Grup `OPEN` mendekati `expires_at` dengan `PAID + PENDING_VERIFICATION == capacity` | Jalankan `barengan:evaluate-group-expiry` → grup masuk `CLOSING` (bukan `EXPIRED`) → Admin klik **Approve** dalam masa `grace_ends_at` → grup selamat menjadi `WAITING_CREDENTIALS`. | `EvaluateGroupExpiry`, `POST /admin/verifications/{id}/approve` (`VerificationService::handleApprove`) | BE-2 + FE-2 (~2 mnt) |
| **DEMO-06** | **Idempotent Auto-Refund** | `budi@barengan.id` / peserta grup `EXPIRED` | Grup `EXPIRED` dengan order `PAID` | Jalankan `php artisan barengan:process-refunds` **2 kali berturut-turut** → run #1 mengkredit 100% (`REFUND`), run #2 mencetak `0 order` (saldo tidak bertambah ganda, 1 baris `refund:order:{id}`). | `ProcessRefunds`, `RefundService::refundSingleOrder` | BE-2 (~1.5 mnt) |
| **DEMO-07** | **Credential Vault (Pre & Post ACTIVE)** | `admin@barengan.id` & customer peserta `GRP-DEMO-S7-VAULTSL` | Grup `WAITING_CREDENTIALS` | Coba akses Vault sebelum `ACTIVE` → ditolak **`403`**. Admin simpan kredensial fiktif + `order_profile_labels` → klik **Aktivasi Grup** (`ACTIVE`) → Customer buka Vault (`gcTime: 0`) → kredensial terdekripsi tampil & `credential_access_logs` bertambah 1. | `POST /admin/provisioning/{id}/credentials`, `/activate`, `GET /vault/orders/{id}` (`CredentialService`, `AdminGroupDetailPage.jsx`, `VaultPage.jsx`) | BE-2 + FE-1 + FE-2 (~2.5 mnt) |
| **DEMO-08** | **Self-Approve Protection** | `admin@barengan.id` | Order `ORD-DEMO-S8-SELF` (milik `admin@barengan.id` sendiri) | Admin login sebagai `admin@barengan.id` dan klik **Approve** pada order miliknya → modal menampilkan **`403 SELF_APPROVE_FORBIDDEN`**, transaksi tidak berubah, dan `audit_logs` mencatat `SELF_APPROVE_BLOCKED` secara persisten. | `POST /admin/verifications/{id}/approve`, `GET /admin/audit-logs` (`VerificationService`, `WalletService`, `AdminVerificationPage.jsx`) | Leader + FE-2 (~1.5 mnt) |

## Reset & Fallback Jika Terjadi Gangguan Saat Demo
- **Reset Cepat:** `php artisan migrate:fresh --seed --seeder=DemoScenarioSeeder` (hanya pada `barengan_demo`).
- **Fallback Cron:** Jika `schedule:work` berhenti, jalankan command spesifik secara manual (`php artisan barengan:expire-payment-holds`, `barengan:evaluate-group-expiry`, `barengan:process-refunds`) atau andalkan `LazyDeadlineEvaluation` pada request API.
- **Fallback AI:** Pastikan `AI_DRIVER=fake` agar Chatbot & AI Product Generator tetap berjalan deterministik tanpa koneksi internet/API key.
