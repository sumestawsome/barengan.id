# Barengan.id: Business Workflow, State Machine, dan Antisipasi Edge Cases
### Dokumen Single Source of Truth (SSOT) — Blueprint Pra-ERD & Materi Audio-Overview NotebookLM
**Brand:** Sumestawsome | **Proyek:** Barengan.id | **Versi:** 1.1.0 (Final Patched Specification — 9 Tambalan Terkunci) | **Target:** Tugas Akhir / Proyek UAS

---

## DAFTAR ISI
1. [Bab 1: Ringkasan Eksekutif & Prinsip Arsitektur Barengan.id](#bab-1-ringkasan-eksekutif--prinsip-arsitektur-barenganid)
   - 1.1 Latar Belakang Masalah & Solusi Bisnis
   - 1.2 Model Bisnis: Reservation-Based Group Buying
   - 1.3 Pemetaan Kebutuhan & Spesifikasi Stack UAS
   - 1.4 Prinsip Pemisahan 4 Siklus Status Independen
2. [Bab 2: Kontrak Aturan Bisnis, 10 Invariants & Parameter Waktu Baku](#bab-2-kontrak-aturan-bisnis-10-invariants--parameter-waktu-baku)
   - 2.1 Tabel Parameter Waktu Baku (UTC & Konfigurasi Demo UAS)
   - 2.2 10 Invariants Sistem (Hukum Mutlak Arsitektur)
3. [Bab 3: End-to-End Business Workflow (3 Aktor)](#bab-3-end-to-end-business-workflow-3-aktor)
   - 3.1 Alur Frontpage (Customer Flow)
   - 3.2 Alur Backpage (Admin Operations Flow)
   - 3.3 Alur System Automation (Cron Scheduler 1 Menit & Lazy API Validation)
   - 3.4 Diagram Alur Menyeluruh (Master Flowchart Mermaid)
4. [Bab 4: State Machine Final (4 Entitas Terpisah)](#bab-4-state-machine-final-4-entitas-terpisah)
   - 4.1 State Machine Grup Patungan (8 Status) & Diagram State
   - 4.2 State Machine Order / Transaksi (8 Status) & Matriks Penguncian Slot
   - 4.3 State Machine Bukti Bayar / Payment Proof (3 Status & Mekanisme Revisi)
   - 4.4 State Machine Mutasi Dompet / Wallet Ledger (3 Status & 5 Jenis Mutasi)
5. [Bab 5: Matriks Antisipasi Case Study & Edge Cases (30 Skenario Komprehensif)](#bab-5-matriks-antisipasi-case-study--edge-cases-30-skenario-komprehensif)
   - 5.1 Matriks Evaluasi Edge Case (Tabel Master 30 Kasus Nyata)
   - 5.2 Analisis Kritis: Mekanisme Concurrency Slot & Atomic Locking
   - 5.3 Analisis Kritis: Resolusi Deadline vs Keterlambatan Verifikasi Admin
   - 5.4 Analisis Kritis: Penanganan Anomali Finansial (Under/Overpayment & Late Transfer)
6. [Bab 6: Batasan 2 Modul AI, Cakupan MVP UAS & Kesiapan Desain ERD](#bab-6-batasan-2-modul-ai-cakupan-mvp-uas--kesiapan-desain-erd)
   - 6.1 Batasan & Guardrails 2 Modul AI (Chatbot Frontpage & Product Generator Backpage)
   - 6.2 Matriks Cakupan: MVP Solid (Wajib di Kode) vs Cukup Kebijakan Tertulis
   - 6.3 8 Skenario Demo Wajib untuk Pengujian Dosen
   - 6.4 Catatan Kepatuhan Terms of Service (ToS) & Akun Demo Fiktif
   - 6.5 Daftar Domain Bisnis, 13 Entitas Final & Pembagian Kepemilikan Tim

---

# Bab 1: Ringkasan Eksekutif & Prinsip Arsitektur Barengan.id

## 1.1 Latar Belakang Masalah & Solusi Bisnis
Layanan digital berbasis langganan premium (seperti Canva Pro Team, Spotify Premium Family, Netflix Premium, CapCut Pro, dan ChatGPT Plus/Team) telah menjadi kebutuhan pokok bagi mahasiswa, kreator konten, dan profesional muda. Namun, harga langganan individual resmi sering kali dirasakan mahal untuk kantong pelajar dan pengguna personal. Di sisi lain, paket keluarga (*Family Plan*) atau tim (*Team Plan*) menawarkan harga per pengguna yang jauh lebih terjangkau, tetapi mensyaratkan pembelian kuota multi-pengguna sekaligus.

Kondisi tersebut melahirkan kebiasaan patungan informal di media sosial (X/Twitter, Telegram, WhatsApp Group). Praktik konvensional ini memiliki banyak kelemahan fatal:
1. **Risiko Penipuan (*Exit Scam*):** Pengelola patungan kabur setelah uang ditransfer oleh para peserta.
2. **Ketidakpastian Waktu Kumpul:** Peserta menunggu berhari-hari tanpa kejelasan apakah kuota akan terpenuhi atau uang akan dikembalikan.
3. **Ketidakadilan Akses:** Peserta yang membayar lebih awal harus menunggu peserta terakhir yang sering kali terlambat transfer atau mangkir (*ghosting*).
4. **Sengketa Finansial:** Pembayaran transfer yang nominalnya kurang, kelebihan, atau bukti transfer palsu yang diedit dengan aplikasi grafis.
5. **Kebocoran Kredensial:** Anggota lain mengubah kata sandi akun bersama secara sepihak atau profil ditimpa sembarangan.

**Barengan.id** hadir di bawah naungan brand **Sumestawsome** sebagai platform digital berbasis *web* yang memfasilitasi patungan langganan akun digital premium secara aman, adil, transparan, dan terautomasi melalui sistem *pre-order group buying*. Barengan.id bertindak sebagai pihak netral (*escrow-like platform*) yang mengunci slot kuota secara adil, menampung dana dengan jaminan pengembalian dana 100% (*auto-refund* ke saldo dompet jika kuota gagal terkumpul), dan mengelola pembagian akses kredensial secara aman dan terenkripsi.

## 1.2 Model Bisnis: Reservation-Based Group Buying
Barengan.id menerapkan model arsitektur **Reservation-Based Group Buying**.

Dalam model ini:
- Slot kuota patungan **dikunci (*locked*) di server saat checkout berhasil dibuat**, bukan saat pengunjung sekadar membuka halaman produk di peramban (*browser*), dan bukan pula ditunda hingga admin menyetujui transfer uang.
- Dengan mengunci slot di muka menggunakan batas waktu pembayaran (*payment hold timeout*) selama **30 menit**, pengguna yang sedang melakukan transfer bank dijamin tidak akan kehilangan slotnya oleh pengguna lain yang baru datang.
- Sebaliknya, jika pengguna tidak menyelesaikan pembayaran dalam 30 menit, sistem secara otomatis melepaskan slot kembali ke pasar agar pengguna lain yang serius dapat mengambilnya.
- Sistem ini menghilangkan fenomena *overselling* (kelebihan jual melebihi kapasitas akun resmi) dan menjamin bahwa sebuah grup hanya dapat berubah menjadi status penuh jika seluruh slot telah diverifikasi pembayarannya secara sah.

## 1.3 Pemetaan Kebutuhan & Spesifikasi Stack UAS
Sistem Barengan.id dirancang secara terukur untuk memenuhi seluruh standar teknis dan fungsional evaluasi Ujian Akhir Semester (UAS):

```
+---------------------------------------------------------------------------------------------------+
|                                     BARENGAN.ID ARCHITECTURE                                      |
+---------------------------------------------------------------------------------------------------+
|  FRONTPAGE (Customer Facing - Vite + React 19 SPA)                                                |
|  - Framework: Vite + React 19 (Client-Side Rendering) + React Router DOM                          |
|  - Styling: Tailwind CSS v4 tema Clean Flat, Family-Friendly Rounded (Primary #023E8A) + Font Sora   |
|  - Server State: TanStack React Query + Axios (apiClient)                                         |
|  - Client State: Zustand (4 store terpisah: guest checkout, filter, admin UI, AI chat)            |
|  - App Context: React Context (AuthContext untuk session Sanctum & CountdownContext server_time)  |
|  - Optimasi: Dynamic SEO sisi klien via komponen DynamicSeo.jsx (native React 19 / useEffect)     |
|  - Notifikasi: react-hot-toast + alert banner dinamis (tanpa tabel notifications di MVP)          |
|  - AI Modul 1: AI Chatbot Rekomendasi Paket & FAQ (RAG data publik real-time via backend API)     |
+---------------------------------------------------------------------------------------------------+
|  BACKPAGE (Admin Dashboard & Operations)                                                          |
|  - Routing: Protected Admin Route (AdminRoute) dengan verifikasi role === 'admin'                 |
|  - Operasional: CRUD Berelasi (Kategori -> Produk -> Paket -> Grup -> Order -> Bukti -> Ledger)  |
|  - File Management: Upload bukti bayar & top-up (disk private) & gambar produk (disk public)      |
|  - Role Authorization: Pemisahan tegas 2 role ('customer' & 'admin') + Immutable Audit Log        |
|  - AI Modul 2: AI Product & Dynamic SEO Generator via input teks / Web Speech API (DRAFT only)    |
+---------------------------------------------------------------------------------------------------+
|  BACKEND & DATABASE (Core Engine)                                                                 |
|  - Arsitektur: RESTful API Laravel 12 dengan kontrak JSON ketat + Laravel Sanctum Bearer Token    |
|  - Database: MySQL Engine InnoDB (13 tabel berelasi ORM penuh, utf8mb4, DECIMAL(12,2) UNSIGNED)   |
|  - Concurrency Control: Transaksi DB atomik (DB::transaction) + Pessimistic Locking (FOR UPDATE)  |
|  - Dokumentasi API: Postman Collection lengkap per modul + Kontrak OpenAPI/Markdown               |
+---------------------------------------------------------------------------------------------------+
```

## 1.4 Prinsip Pemisahan 4 Siklus Status Independen
Kesalahan terbesar dalam merancang sistem patungan adalah menyatukan seluruh status (grup, order, bukti bayar, dan saldo) ke dalam satu kolom status raksasa. Barengan.id menerapkan prinsip arsitektur **Pemisahan 4 Siklus Status Independen**:

```
+-----------------------------------------------------------------------------+
|               4 SIKLUS STATUS INDEPENDEN DALAM BARENGAN.ID                  |
+-----------------------------------------------------------------------------+
|  1. GRUP PATUNGAN        : DRAFT -> OPEN -> CLOSING -> WAITING_CREDENTIALS  |
|                            -> ACTIVE -> COMPLETED / EXPIRED / CANCELLED     |
|  2. ORDER / TRANSAKSI    : AWAITING_PAYMENT -> PENDING_VERIFICATION         |
|                            -> REVISION_REQUIRED -> PAID -> ACTIVE           |
|                            -> COMPLETED / CANCELLED / REFUNDED              |
|  3. BUKTI BAYAR          : PENDING -> APPROVED / REJECTED                   |
|                            (Mendukung bukti Order maupun bukti Top-Up)      |
|  4. MUTASI DOMPET LEDGER : Status: PENDING / POSTED / REJECTED              |
|                            Jenis : TOPUP / CHECKOUT_DEBIT / REFUND          |
|                                    / PAYMENT_CREDIT / ADJUSTMENT            |
+-----------------------------------------------------------------------------+
```

**Alasan Arsitektur Pemisahan Ini Wajib:**
1. **Objek Bisnis Memiliki Siklus Hidup Berbeda:** Grup dapat berada dalam masa tunggu verifikasi admin (`CLOSING`), sementara sebuah order di dalamnya sudah berstatus lunas (`PAID`).
2. **Dukungan Multi-Percobaan Pembayaran & Dual-FK Bukti Bayar:** Bukti pembayaran dapat berstatus `REJECTED` (misalnya karena foto struk buram), tetapi order tetap berstatus `REVISION_REQUIRED` (slot tetap terkunci) karena pelanggan masih diberi jendela waktu revisi. Selain itu, tabel `payment_proofs` mendukung baik bukti pembayaran order (`order_id` terisi) maupun bukti transfer top-up saldo (`wallet_transaction_id` terisi).
3. **Integritas Finansial Mutlak:** Order dapat dibatalkan (`CANCELLED`), tetapi uang transfer yang telanjur masuk ke rekening bank wajib dicatat dalam siklus mutasi dompet sebagai `PAYMENT_CREDIT` (kredit saldo pengguna), bukan dibiarkan hilang atau sekadar menghapus baris transaksi lama.

---

# Bab 2: Kontrak Aturan Bisnis, 10 Invariants & Parameter Waktu Baku

## 2.1 Tabel Parameter Waktu Baku
Seluruh catatan waktu (*timestamp*) di dalam sistem Barengan.id wajib dihitung oleh server backend dan disimpan dalam standar **UTC** (ISO 8601 pada response JSON, dilengkapi field `server_time` di level root). Konversi ke zona waktu lokal pengguna (misalnya WITA atau WIB) hanya dilakukan pada lapisan antarmuka pengguna (*Frontend UI Presentation Layer*).

Untuk keperluan pengujian langsung dan demonstrasi di hadapan Dosen Penguji UAS, parameter waktu sistem dikonfigurasi melalui `config/barengan.php` dan `.env`:

| No | Parameter Konfigurasi | Nama Atribut Sistem | Nilai Standar Produksi | Nilai Konfigurasi Demo UAS | Deskripsi Fungsional & Batasan Sistem |
|:--:|:---|:---|:---:|:---:|:---|
| 1 | Hold Slot Transfer | `hold_expires_at` | **30 Menit** | **1 – 2 Menit** | Batas waktu penahanan slot sementara sejak checkout dibuat. Jika waktu menuju `expires_at` grup kurang dari 30 menit, maka nilai `hold_expires_at` otomatis dipangkas agar tidak melampaui `expires_at`. |
| 2 | Batas Pengumpulan Grup | `expires_at` | **3 Hari** (`open_duration_hours: 72`) | **2 – 5 Menit** | Batas waktu grup mencari peserta hingga kuota penuh. Ditentukan per paket langganan. Dihitung sejak pembayaran peserta #1 terverifikasi (`PAID`). |
| 3 | Batas Revisi Bukti Bayar | `revision_expires_at` | **2 Jam** | **1 – 2 Menit** | Batas waktu pelanggan mengunggah ulang bukti bayar setelah menerima penolakan admin (maksimal 3 kali penolakan). Hanya berlaku saat grup masih `OPEN` atau `DRAFT`. |
| 4 | Masa Tenggang Verifikasi | `grace_ends_at` | **12 Jam** | **2 Menit** | Jendela waktu ekstra khusus admin untuk menyelesaikan verifikasi transfer pada grup `CLOSING`. Peserta baru dilarang masuk. |
| 5 | SLA Pengisian Kredensial | `credential_due_at` | Target: **24 Jam**<br>Batas: **48 Jam** | Target: **2 Menit**<br>Batas: **4 Menit** | Batas waktu admin membeli akun resmi dan menerbitkan kredensial ke Credential Vault setelah grup penuh. Jika lewat 48 jam, grup otomatis dibatalkan dan uang peserta direfund 100%. |
| 6 | Masa Aktif Langganan | `starts_at` s/d `ends_at` | Sesuai Paket (misal 30 Hari) | **5 – 10 Menit** | Periode aktif akun langganan. Wajib mulai dihitung sejak grup berubah status menjadi `ACTIVE`, bukan sejak tanggal pelanggan melakukan pembayaran. |
| 7 | Pengingat Masa Habis | Alert Banner H-3 | **H-3 Sebelum `ends_at`** | **1 Menit Sebelum `ends_at`** | Ditampilkan sebagai *alert banner* dinamis di UI Frontend yang dihitung langsung dari tanggal `ends_at` grup (tanpa memerlukan tabel `notifications` di MVP). |

## 2.2 10 Invariants Sistem (Hukum Mutlak Arsitektur)
Invariants adalah aturan dasar yang **dilarang keras dilanggar** dalam kondisi apa pun, baik pada logika kode backend, query database, otomasi cron, maupun aksi manual admin.

1. **INVARIANT 1: Kapasitas Grup & Keunikan Slot Terkunci di Level Database (*Strict Capacity & Generated Columns*)**
   Jumlah slot terpakai yang dihitung dari total order berstatus `AWAITING_PAYMENT`, `PENDING_VERIFICATION`, `REVISION_REQUIRED`, `PAID`, dan `ACTIVE` pada suatu grup tidak boleh melebihi atribut `capacity_snapshot` dari grup tersebut. Penguncian wajib dilakukan secara atomik di server menggunakan `DB::transaction()` dan `SELECT ... FOR UPDATE`. Keunikan 1 draft aktif per user per paket dijaga oleh *generated column nullable* `groups.draft_key`, dan keunikan 1 order aktif per user per grup dijaga oleh *generated column nullable* `orders.active_slot_key`.
2. **INVARIANT 2: Snapshot Finansial & Parameter Paket Terkunci (*Immutable Order Snapshot*)**
   Ketika order dan grup dibuat, sistem wajib menyalin (*snapshot*) harga per slot, durasi paket, tipe akses, dan kapasitas ke dalam baris data transaksi. Perubahan harga atau penonaktifan paket oleh admin di masa depan tidak boleh mengubah nilai tagihan pada order yang sedang berjalan.
3. **INVARIANT 3: 1 Order = 1 Slot & Pembayaran Eksklusif (*Single Seat, Single Method*)**
   Setiap order hanya memesan tepat 1 slot kuota grup. Seorang pengguna hanya diperbolehkan memiliki maksimal 1 order aktif pada grup yang sama. Setiap order hanya dapat dilunasi menggunakan 1 metode pembayaran tunggal (Transfer Bank Manual ATAU Saldo Dompet). Tidak ada sistem *split payment* di MVP.
4. **INVARIANT 4: Slot Hold Terpangkas Dinamis (*Dynamic Capped Reservation*)**
   Penahanan slot untuk metode transfer memiliki batas waktu standar 30 menit. Namun, jika sisa waktu menuju batas akhir grup (`expires_at`) lebih pendek dari 30 menit, maka batas hold slot order otomatis dipotong mengikuti `expires_at`. Slot yang habis waktu wajib segera dilepas kembali ke publik.
5. **INVARIANT 5: Bukti Bayar Tepat Waktu Wajib Dilindungi (*Protected Valid Submission*)**
   Pelanggan yang telah mengunggah bukti pembayaran sah sebelum `expires_at` tercapai tidak boleh digugurkan secara sepihak hanya karena admin terlambat memeriksa mutasi bank. Sistem wajib mengalihkan grup ke status masa tenggang `CLOSING` selama akumulasi `PAID + PENDING_VERIFICATION >= capacity`.
6. **INVARIANT 6: Ledger Dompet Terkontrol & Saldo Nir-Negatif (*Controlled Immutable Ledger*)**
   Kolom saldo ringkasan `users.balance` hanyalah cache yang selalu dimutasi secara atomik bersama baris catatan di tabel `wallet_transactions`. Hanya baris top-up berstatus `PENDING` yang boleh berubah **sekali** menjadi `POSTED` atau `REJECTED`. Baris yang sudah `POSTED` dilarang keras di-`UPDATE` atau di-`DELETE`. Setiap koreksi nominal wajib dicatat sebagai baris mutasi baru bertipe `ADJUSTMENT`. Saldo dompet dilarang bernilai negatif (`balance >= 0`).
7. **INVARIANT 7: Pengembalian Dana Otomatis Bersifat Idempoten (*Idempotent 100% Wallet Refund*)**
   Seluruh pengembalian dana akibat grup kedaluwarsa (`EXPIRED`), dibatalkan (`CANCELLED`), atau gagal penyediaan akun wajib dikembalikan 100% ke saldo dompet pengguna tanpa potongan biaya admin. Eksekusi pengembalian dana wajib idempoten dengan menerapkan kolom **`idempotency_key` (UNIQUE)** pada `wallet_transactions` (contoh: `refund:order:{id}` dan `payment_credit:proof:{id}`), sehingga cron yang berjalan berulang kali tidak pernah menghasilkan pengembalian dana ganda. Tidak ada fitur penarikan uang tunai (*withdraw*) di MVP.
8. **INVARIANT 8: Pemisahan Kuota Penuh vs Server-Side Vault Decryption (*No Credential Before Active*)**
   Kondisi kuota terpenuhi (`PAID == capacity`) hanya memindahkan grup ke status `WAITING_CREDENTIALS`. Kredensial akun bersama (`SHARED_LOGIN`) dienkripsi AES-256 di database dan **wajib didekripsi di server** (`Crypt::decryptString`) serta dikirim melalui HTTPS hanya jika order berstatus `ACTIVE` (serta dicatat di `credential_access_logs`). Frontend wajib menyetel `gcTime: 0` dan dilarang menyimpan kredensial di Zustand atau `localStorage`.
9. **INVARIANT 9: Guardrails Ketat Dua Modul AI (*Deterministic AI Isolation*)**
   Modul AI Chatbot di frontpage dilarang keras mengarang informasi stok, harga, maupun kebijakan pengembalian dana, dan dilarang memiliki akses ke order, saldo, atau kredensial; jawaban wajib bersumber dari `CatalogService`, `SlotCounter`, dan tabel `faqs` resmi. Modul AI Product Generator di backpage hanya menghasilkan draft JSON berstatus `DRAFT` (tanpa harga, kapasitas, durasi, atau `access_type`) yang wajib dilengkapi dan dipublikasikan manual oleh admin (*human-in-the-loop*).
10. **INVARIANT 10: Pemisahan Kepentingan 2 Role & Rekam Jejak Audit (*Separation of Duties & Auditability*)**
    Sistem MVP hanya menggunakan 2 role (`customer` dan `admin`, tanpa role Superadmin). Admin dilarang keras memverifikasi dan menyetujui bukti pembayaran dari order yang dibuat oleh akun miliknya sendiri (`403 Forbidden`). Seluruh tindakan sensitif admin (persetujuan/penolakan pembayaran, penerbitan kredensial, pembatalan grup, koreksi salah approve oleh admin lain, dan penyesuaian saldo) wajib dicatat secara otomatis dalam tabel `audit_logs` beserta identitas admin, alamat IP, timestamp, dan alasan perubahan.

---

# Bab 3: End-to-End Business Workflow (3 Aktor)

Workflow Barengan.id digerakkan oleh interaksi harmonis antara tiga aktor utama: **Pelanggan (Frontpage)**, **Admin Operasional (Backpage)**, dan **Otomasi Sistem (Cron Scheduler & Lazy API Validation)**.

```
       +-----------------------------------------------------------------+
       |                        TIGA AKTOR SISTEM                        |
       +-----------------------------------------------------------------+
       |  1. CUSTOMER (Frontpage) : Eksplorasi, Reservasi, Bayar, Akses  |
       |  2. ADMIN (Backpage)     : Review Bukti, Isi Akun, Audit Log    |
       |  3. SYSTEM AUTOMATION    : Cron 1 Menit, Auto-Expire, Refund    |
       +-----------------------------------------------------------------+
```

## 3.1 Alur Frontpage (Customer Flow)
1. **Eksplorasi Katalog & Konsultasi AI (Guest Mode):**
   - Pengunjung dapat menjelajahi katalog produk, filter kategori, memilih durasi langganan, dan membaca FAQ tanpa perlu login.
   - Pengunjung dapat membuka widget AI Chatbot untuk menanyakan rekomendasi paket atau aturan sistem.
   - Jika pengunjung menekan tombol checkout, sistem mendeteksi status autentikasi. Pilihan ID produk/paket/grup tamu disimpan sementara di Zustand (`useGuestCheckoutStore` — hanya ID, bukan harga/slot). Setelah login/register, pengguna langsung diarahkan kembali ke halaman checkout dengan data harga & sisa slot terbaru dari backend.
2. **Pemilihan Grup atau Request Grup Baru:**
   - **Jalur Bergabung (Join Existing Group):** Pelanggan memilih grup yang berstatus `OPEN`. Sistem menampilkan sisa slot aktual (diperbarui via React Query polling 15 detik), harga, dan hitung mundur `expires_at`.
   - **Jalur Request Grup Baru (New Group Request):** Jika tidak ada grup yang tersedia atau grup yang ada sudah penuh, pelanggan menekan `Request Grup Baru`. Sistem **langsung membuat entitas grup baru berstatus `DRAFT`** (tersembunyi dari katalog publik, dikawal generated column `draft_key`) dan membuat order peserta #1 untuk pemohon. Tidak memerlukan persetujuan manual admin di awal.
3. **Checkout & Penguncian Slot (Atomic Reservation):**
   - Pelanggan meninjau rincian pesanan.
   - Untuk produk bertipe `INVITE` (misalnya Canva Pro Team, Spotify Family), pelanggan wajib mengisi input formulir `invite_email` (email akun pribadi yang akan diundang).
   - Pelanggan mencentang persetujuan Syarat & Ketentuan Layanan (termasuk klausul bahwa pengembalian dana berupa saldo dompet kredit belanja, tanpa fitur withdraw).
   - Pelanggan menekan tombol `Buat Pesanan`. Backend menjalankan transaksi atomik dengan *pessimistic lock* (`SELECT ... FOR UPDATE`), mengunci 1 slot grup, dan menetapkan timer `hold_expires_at` selama 30 menit (atau dipangkas sesuai sisa `expires_at`).
4. **Pembayaran Pesanan:**
   - **Opsi A — Saldo Dompet:** Jika saldo mencukupi, sistem langsung mendebit saldo dompet via transaksi ledger atomik, order seketika menjadi `PAID`, dan slot terkunci permanen.
   - **Opsi B — Transfer Bank Manual:** Sistem menampilkan nomor rekening tujuan bank, nama pemilik rekening, nominal pembayaran hingga digit tepat, serta countdown 30 menit berbasis `server_time` dari `CountdownContext`. Pelanggan diberi fleksibilitas berganti metode pembayaran ke Saldo Dompet selama status masih `AWAITING_PAYMENT` atau `REVISION_REQUIRED` (tanpa menambah timer).
5. **Unggah Bukti Bayar & Penanganan Revisi:**
   - Pelanggan mentransfer uang dan mengunggah foto struk/tangkapan layar bukti transfer sebelum timer 30 menit habis. Berkas disimpan aman di disk privat server.
   - Setelah diunggah, order berpindah status menjadi `PENDING_VERIFICATION` dan bukti bayar tercatat berstatus `PENDING`. Slot tetap terkunci aman selama antrean verifikasi admin.
   - Jika admin menolak bukti karena buram atau nominal tidak sesuai, order berpindah ke status `REVISION_REQUIRED`. Pelanggan menerima pesan penolakan di halaman detail dan diberikan waktu **2 jam** untuk mengunggah bukti baru (maksimal 3 kali penolakan akumulatif). Jika pelanggan membiarkan waktu 2 jam habis, order otomatis dibatalkan (`CANCELLED`) dan slot dilepas.
6. **Pemantauan Progres Grup:**
   - Pada halaman detail grup dan pesanan, pelanggan dapat memantau progres kuota secara transparan: jumlah slot lunas (`PAID`), slot yang sedang direservasi (`AWAITING_PAYMENT` / `PENDING_VERIFICATION` / `REVISION_REQUIRED`), dan hitung mundur `expires_at`.
   - Pelanggan **tidak memiliki fitur pembatalan mandiri** jika order sudah berstatus `PAID` atau `PENDING_VERIFICATION` demi menjaga kestabilan progres anggota grup lain. Pembatalan mandiri hanya diizinkan saat order masih berstatus `AWAITING_PAYMENT` atau `REVISION_REQUIRED`.
7. **Penerimaan Akses di Credential Vault:**
   - Setelah seluruh kuota terbayar penuh (`PAID == capacity`), grup berpindah ke `WAITING_CREDENTIALS`.
   - Begitu admin menyelesaikan pembelian akun dan mengaktifkan grup menjadi `ACTIVE`, status grup & order berubah.
   - Pelanggan membuka tab **Credential Vault** (dengan konfigurasi React Query `gcTime: 0` dan `staleTime: 0`):
     - *Produk Shared Login (Netflix, CapCut):* Server mendekripsi password menggunakan `Crypt::decryptString`, mencatat akses ke `credential_access_logs`, lalu mengirim email, password plaintext terdekripsi, label profil anggota, dan panduan penggunaan (`usage_guide`) melalui HTTPS.
     - *Produk Invite (Canva, Spotify):* Menampilkan status pengiriman undangan (`PENDING`/`SENT`) ke `invite_email` pelanggan beserta panduan klik tautan aktivasi resmi.
8. **Pasca-Pemakaian & Pelaporan Masalah:**
   - Pelanggan melihat *alert banner* pengingat dinamis pada H-3 sebelum masa langganan berakhir (`ends_at`).
   - Jika terjadi kendala akun selama masa aktif (misalnya password akun bersama diganti pihak tidak bertanggung jawab), pelanggan dapat mengirimkan tiket laporan masalah (*complaint ticket*) melalui halaman Komplain.
   - Saat `ends_at` tercapai, status order dan grup otomatis berpindah menjadi `COMPLETED`, dan akses endpoint Credential Vault otomatis ditutup.

## 3.2 Alur Backpage (Admin Operations Flow)
1. **Manajemen Produk & AI Product Generator:**
   - Admin dapat membuat produk baru secara konvensional atau memanfaatkan **Modul AI 2 (AI Product Generator)**.
   - Admin memberikan instruksi suara (diubah jadi teks di browser via *Web Speech API* + fallback teks) atau mengetikkan deskripsi singkat.
   - AI menghasilkan draft JSON berisi: judul produk, slug SEO, ringkasan, deskripsi pemasaran, panduan penggunaan (`usage_guide`), 3 butir FAQ, `meta_title`, dan `meta_description`.
   - Seluruh keluaran AI hanya mengisi form dengan status `DRAFT` dan **tidak pernah** mengisi harga, kapasitas, durasi, atau `access_type`. Admin wajib melengkapi Paket (`plans`) dan menyetujui publikasi secara manual (*human-in-the-loop*).
2. **Antrean Verifikasi Pembayaran Order & Top-Up (FIFO Priority Queue):**
   - Admin membuka dashboard verifikasi bukti transfer order maupun top-up dompet yang diurutkan secara FIFO (*First-In, First-Out*) berdasarkan tenggat terdekat.
   - Sistem memblokir admin agar **tidak dapat memverifikasi order miliknya sendiri** (`403 Forbidden`).
   - Jika berkas bukti memiliki `is_duplicate_hash = true` (SHA-256 identik dengan bukti sebelumnya), antrean menampilkan **badge peringatan merah `DUPLICATE_HASH`** agar admin lebih waspada mengecek mutasi bank.
   - Admin memeriksa gambar bukti privat (di-stream via endpoint aman) dan mencocokkan mutasi rekening bank:
     - *Valid & Pas:* Admin menekan `Approve`. Bukti bayar menjadi `APPROVED`, order menjadi `PAID`. Jika ini adalah order peserta #1 pada grup `DRAFT`, maka grup seketika berubah menjadi `OPEN` dan timer `expires_at` mulai berjalan.
     - *Buram / Salah / Nominal Kurang:* Admin menekan `Reject`, memilih alasan penolakan standar (misal: "Foto buram tidak terbaca", "Nominal transfer kurang Rp 5.000"), dan menginput catatan. Bukti menjadi `REJECTED`, order menjadi `REVISION_REQUIRED` (waktu revisi 2 jam berjalan).
     - *Nominal Kurang Telanjur Masuk Rekening:* Admin mencatat nominal aktual yang masuk ke kolom `amount_received`. Nominal tersebut dikonversi menjadi saldo kredit dompet pelanggan (`PAYMENT_CREDIT` dengan `idempotency_key` unik). Pelanggan top-up sisa kekurangannya, lalu melunasi order menggunakan saldo dompet penuh.
     - *Nominal Lebih:* Admin menekan `Approve`. Order disahkan menjadi `PAID`, dan nominal kelebihan transfer secara otomatis dikreditkan oleh sistem sebagai `PAYMENT_CREDIT` ke saldo dompet pelanggan.
   - Untuk koreksi salah approve sebelum grup `ACTIVE`: hanya dapat dilakukan oleh **admin lain** (bukan admin yang menyetujui sebelumnya) disertai alasan wajib yang terekam di `audit_logs`.
3. **Penyediaan Kredensial & Aktivasi Layanan (Provisioning SLA):**
   - Ketika grup telah berstatus `WAITING_CREDENTIALS` (semua slot `PAID`), tugas provisioning muncul dengan target SLA 24 jam dan batas keras 48 jam (`credential_due_at`).
   - **Eksekusi Sesuai Tipe Akses:**
     - *Shared Login:* Admin memasukkan username/email utama, password akun (dienkripsi AES-256 saat disimpan), catatan panduan, serta memetakan `profile_label` (Profil 1 s/d Profil N) untuk masing-masing order peserta.
     - *Invite:* Admin mengirimkan undangan resmi dari dasbor vendor ke masing-masing `invite_email` peserta, lalu memperbarui `invite_status` menjadi `SENT` di dashboard admin.
   - Tombol `Aktivasi Grup` terkunci (*disabled*) apabila data kredensial/undangan belum lengkap. Begitu ditekan, grup berpindah ke `ACTIVE`, tanggal `starts_at` dicatat saat itu juga, dan `ends_at` dihitung maju berdasarkan `duration_days_snapshot`.
4. **Penyelesaian Komplain & Pembatalan Darurat:**
   - Admin menanggapi tiket komplain customer (dikelola melalui `ComplaintController`). Untuk insiden pembajakan password `SHARED_LOGIN`, admin merotasi password di vendor, memperbarui record `credentials` (menaikkan `version`), dan membalas tiket.
   - Jika akun resmi terkena penutupan permanen (*force majeure*), admin membatalkan grup secara darurat menjadi `CANCELLED` dengan alasan wajib, memicu pengembalian dana ke saldo dompet seluruh peserta.
5. **Pencatatan Audit Log & Statistik Dashboard:**
   - Seluruh aksi sensitif admin tercatat otomatis di `audit_logs` via interface `AuditLogger` dan dapat dipantau secara *read-only* di halaman Audit Log. Dashboard ringkasan (`AdminDashboardController`) menampilkan alert merah untuk grup `CLOSING` dan `WAITING_CREDENTIALS` yang mendekati SLA.

## 3.3 Alur System Automation (Cron Scheduler 1 Menit & Lazy API Validation)
Sistem Barengan.id dikawal oleh **7 Artisan Commands** di `routes/console.php` yang berjalan setiap 1 menit sekali di server backend, didukung oleh **Lazy API Validation** (*defense-in-depth*):

```
+---------------------------------------------------------------------------------------------------+
|                            SCHEDULED BACKGROUND JOBS (CRON TIAP 1 MENIT)                          |
+---------------------------------------------------------------------------------------------------+
|  1. ExpirePaymentHolds         : Membatalkan order AWAITING_PAYMENT lewat hold_expires_at         |
|  2. ExpireRevisions            : Membatalkan order REVISION_REQUIRED lewat revision_expires_at    |
|  3. EvaluateGroupExpiry        : Mengevaluasi grup OPEN yang melewati expires_at:                 |
|     - Jika (PAID + PENDING_VERIFICATION) >= capacity -> Pindah ke CLOSING (grace 12 jam)          |
|     - Jika (PAID + PENDING_VERIFICATION) < capacity  -> Pindah ke EXPIRED & Trigger Refund        |
|  4. EvaluateClosingGrace       : Mengevaluasi grup CLOSING yang melewati grace_ends_at -> EXPIRED |
|  5. ProcessRefunds             : Mengeksekusi kredit saldo 100% (idempoten) utk EXPIRED/CANCELLED |
|  6. EnforceCredentialSla       : Membatalkan grup WAITING_CREDENTIALS yang lewat 48 jam           |
|  7. ProcessSubscriptionLifecycle : Mengubah grup & order ACTIVE yang melewati ends_at -> COMPLETED|
+---------------------------------------------------------------------------------------------------+
```

### Mekanisme Pertahanan Ganda: Lazy API Validation
Setiap endpoint API transaksi pelanggan (`checkout`, `upload proof`, `cancel`, `switch-to-wallet`) melakukan pemeriksaan timestamp UTC secara langsung di level middleware/service sebelum memproses request. Jika `hold_expires_at` atau `expires_at` grup sudah lewat meski Cron belum sempat berjalan, API seketika menolak permintaan dan mengeksekusi transisi kedaluwarsa saat itu juga.

---

## 3.4 Diagram Alur Menyeluruh (Master Flowchart Mermaid)
```mermaid
flowchart TD
  subgraph FRONTPAGE_CUSTOMER ["AKTOR 1: PELANGGAN (FRONTPAGE VITE + REACT)"]
    A["Tamu Eksplorasi Katalog & Tanya AI Chatbot"] --> B{"Sudah Login?"}
    B -- Belum --> C["Simpan ID ke Zustand -> Daftar / Login"]
    B -- Sudah --> D["Pilih Produk & Paket Durasi"]
    C --> D
    D --> E{"Ketersediaan Grup?"}
    E -- Ada Grup OPEN --> F["Pilih Grup Terbuka"]
    E -- Tidak Ada / Penuh --> G["Pilih Request Grup Baru"]
    G --> H["Buat Grup DRAFT (Hidden via draft_key)"]
    F --> I["Checkout & Kunci 1 Slot (FOR UPDATE)"]
    H --> I
    I --> J{"Metode Pembayaran?"}
    J -- Saldo Dompet Cukup --> K["Debit Saldo Dompet (Langsung PAID)"]
    J -- Transfer Bank Manual --> L["Hold Slot 30 Menit (AWAITING_PAYMENT)"]
    L --> M["Transfer & Upload Bukti Bayar Privat"]
    M --> N["Order PENDING_VERIFICATION"]
  end

  subgraph BACKPAGE_ADMIN ["AKTOR 2: ADMIN OPERASIONAL (BACKPAGE)"]
    N --> O{"Review Bukti (Cek Mutasi, Hash & Anti Self-Approve 403)"}
    O -- Bukti Salah / Kurang --> P{"Grup Masih OPEN / DRAFT?"}
    P -- Ya (Penolakan ke 1/2) --> Q["Reject: REVISION_REQUIRED (Batas 2 Jam)"]
    P -- Tidak (Grup CLOSING / Reject ke-3) --> R["Reject Final: Order CANCELLED (Slot Rilis)"]
    O -- Bukti Sah & Pas / Lebih --> S["Approve: Order PAID (+ Kelebihan Jadi Saldo)"]
    S --> T{"Apakah Order Peserta #1 Grup DRAFT?"}
    T -- Ya --> U["Grup Berubah DRAFT -> OPEN (Timer Mulai)"]
    T -- Tidak --> V["Hitung Akumulasi Slot Lunas (PAID)"]
    U --> V
    W["Beli Akun Vendor & Input Vault / Kirim Invite"] --> X["Aktivasi: Grup ACTIVE (starts_at Dicatat)"]
  end

  subgraph SYSTEM_AUTOMATION ["AKTOR 3: OTOMASI SISTEM & CRON 1 MENIT"]
    L -- Waktu 30 Menit Habis --> Y["Order CANCELLED (Slot Dilepas)"]
    Q -- Waktu 2 Jam Habis --> Y
    Q -- Upload Ulang Bukti --> N
    V --> Z{"Jumlah PAID == Capacity?"}
    Z -- Belum Penuh --> AA{"Waktu expires_at Lewat?"}
    AA -- Belum --> V
    AA -- Ya --> AB{"(PAID + PENDING) >= Capacity?"}
    AB -- Ya --> AC["Grup Pindah ke CLOSING (Maks 12 Jam)"]
    AB -- Tidak --> AD["Grup Langsung EXPIRED"]
    AC --> AE{"Semua Verifikasi Selesai & Penuh?"}
    AE -- Penuh --> AF["Grup WAITING_CREDENTIALS"]
    AE -- Gagal Penuh / Grace 12 Jam Lewat --> AD
    Z -- Penuh --> AF
    AF --> W
    AF -- Lewat Batas 48 Jam Belum Aktif --> AG["Grup CANCELLED (SLA Breached)"]
    AD --> AH["Auto-Refund 100% Saldo via idempotency_key"]
    AG --> AH
    X --> AI["Masa Langganan Berjalan (Alert Banner H-3)"]
    AI -- Waktu ends_at Tercapai --> AJ["Grup & Order COMPLETED (Vault Ditutup)"]
  end
```

---

# Bab 4: State Machine Final (4 Entitas Terpisah)

## 4.1 State Machine Grup Patungan (8 Status)
```
+-----------------------------------------------------------------------------------+
|                         8 STATUS GRUP PATUNGAN BARENGAN.ID                        |
+-----------------------------------------------------------------------------------+
|  1. DRAFT               : Permintaan grup baru oleh user, tersembunyi dari publik |
|  2. OPEN                : Aktif di katalog publik, menerima peserta baru          |
|  3. CLOSING             : Masa tenggang review admin (maks 12 jam)                |
|  4. WAITING_CREDENTIALS : Kuota lunas 100%, menunggu pengisian akun oleh admin   |
|  5. ACTIVE              : Akun siap digunakan, masa aktif langganan berjalan      |
|  6. COMPLETED           : Masa langganan selesai secara normal                    |
|  7. EXPIRED             : Gagal memenuhi kuota hingga batas waktu, auto-refund    |
|  8. CANCELLED           : Dibatalkan sistem/admin, auto-refund untuk order lunas  |
+-----------------------------------------------------------------------------------+
```

### Tabel Transisi Status Grup Patungan:
| Status Asal | Kondisi / Pemicu Transisi | Status Tujuan | Dampak Bisnis & Finansial |
|:---|:---|:---|:---|
| *(Baru)* | Admin membuat grup langsung dari backpage | `OPEN` | Grup langsung muncul di katalog publik, `expires_at` berjalan. |
| *(Baru)* | Pelanggan menekan `Request Grup Baru` | `DRAFT` | Grup dibuat privat (`draft_key` terkunci), menunggu pembayaran order peserta #1. |
| `DRAFT` | Pembayaran order peserta #1 terverifikasi (`PAID`) | `OPEN` | `draft_key` otomatis menjadi `NULL`, grup tampil publik, timer `expires_at` mulai berjalan. |
| `DRAFT` | Order peserta #1 kedaluwarsa, ditolak final, atau dibatalkan | `CANCELLED` | `draft_key` menjadi `NULL`, grup ditutup permanen tanpa pernah muncul di publik. |
| `OPEN` | Jumlah order `PAID` mencapai target `capacity_snapshot` | `WAITING_CREDENTIALS` | Grup ditutup dari pendaftaran baru; timer SLA pengisian akun (24–48 jam) dimulai. |
| `OPEN` | Waktu `expires_at` terlewati DAN rumus `PAID + PENDING_VERIFICATION >= capacity` bernilai **BENAR** | `CLOSING` | Pendaftaran peserta baru ditutup; masa tenggang review admin maksimal 12 jam (`grace_ends_at`) aktif. |
| `OPEN` | Waktu `expires_at` terlewati DAN rumus `PAID + PENDING_VERIFICATION >= capacity` bernilai **SALAH** | `EXPIRED` | Grup langsung dinyatakan gagal; sistem mengeksekusi Auto-Refund 100% saldo ke seluruh order `PAID`. |
| `CLOSING` | Seluruh verifikasi disetujui hingga jumlah `PAID` = `capacity_snapshot` | `WAITING_CREDENTIALS` | Kuota berhasil diselamatkan; admin melanjutkan ke proses penyediaan akun. |
| `CLOSING` | Terdapat reject yang membuat grup mustahil penuh, ATAU waktu `grace_ends_at` (12 jam) habis | `EXPIRED` | Grup gagal; sistem mengeksekusi Auto-Refund 100% saldo ke seluruh order `PAID`. |
| `WAITING_CREDENTIALS` | Admin selesai mengisi data akun / mengirim seluruh undangan, lalu klik aktivasi | `ACTIVE` | Kredensial aktif di Credential Vault; `starts_at` dicatat saat itu juga, `ends_at` dihitung maju. |
| `WAITING_CREDENTIALS` | Batas SLA 48 jam terlewati, atau admin membatalkan karena stok akun habis | `CANCELLED` | Grup dibatalkan sistem/admin; sistem mengeksekusi Auto-Refund 100% saldo ke seluruh order `PAID`. |
| `WAITING_CREDENTIALS` | **Admin lain** (bukan penyetuju awal) melakukan koreksi salah approve sebelum `ACTIVE` | `OPEN` | Order keliru dibatalkan, tercatat di `audit_logs`, grup dibuka lagi dengan tambahan waktu 24 jam. |
| `ACTIVE` | Waktu `ends_at` terlewati secara normal | `COMPLETED` | Siklus langganan selesai; hak akses endpoint Credential Vault ditutup. |
| `ACTIVE` | Terjadi gangguan fatal vendor (*force majeure*) yang disetujui admin untuk dibatalkan | `CANCELLED` | Grup dihentikan di tengah jalan; admin menerbitkan pengembalian dana prorata/penuh ke saldo pengguna. |

### Diagram State Grup Patungan (Mermaid):
```mermaid
stateDiagram-v2
  [*] --> DRAFT : Pelanggan Request Grup
  [*] --> OPEN : Admin Buat Grup Langsung
  DRAFT --> OPEN : Peserta #1 Lunas (PAID)
  DRAFT --> CANCELLED : Peserta #1 Timeout / Batal
  OPEN --> WAITING_CREDENTIALS : Kuota Lunas Penuh (PAID == Cap)
  OPEN --> CLOSING : expires_at Lewat & (PAID+Pending >= Cap)
  OPEN --> EXPIRED : expires_at Lewat & (PAID+Pending < Cap)
  CLOSING --> WAITING_CREDENTIALS : Verifikasi Berhasil & Kuota Penuh
  CLOSING --> EXPIRED : Verifikasi Ditolak / Grace 12 Jam Habis
  WAITING_CREDENTIALS --> ACTIVE : Kredensial Lengkap & Admin Aktivasi
  WAITING_CREDENTIALS --> CANCELLED : SLA 48 Jam Habis / Akun Gagal
  WAITING_CREDENTIALS --> OPEN : Koreksi Salah Approve oleh Admin Lain
  ACTIVE --> COMPLETED : Masa Habis (ends_at Lewat)
  ACTIVE --> CANCELLED : Gangguan Fatal Akun Vendor (Prorata)
  COMPLETED --> [*]
  EXPIRED --> [*]
  CANCELLED --> [*]
```

---

## 4.2 State Machine Order / Transaksi (8 Status)
### Matriks Penguncian Slot (*Slot Allocation Rule*):
- **Status yang MENGUNCI Slot Kuota (`active_slot_key` TERISI):** `AWAITING_PAYMENT`, `PENDING_VERIFICATION`, `REVISION_REQUIRED`, `PAID`, `ACTIVE`.
- **Status yang TIDAK Mengunci Slot Kuota (`active_slot_key` NULL):** `CANCELLED`, `REFUNDED`, `COMPLETED`.

### Tabel Transisi Status Order:
| Status Asal | Kondisi / Pemicu Transisi | Status Tujuan | Mengunci Slot? | Catatan Finansial & Ledger |
|:---|:---|:---|:---:|:---|
| *(Baru)* | Pelanggan checkout memilih metode Transfer Bank Manual | `AWAITING_PAYMENT` | **YA** | Slot di-hold 30 menit (dipangkas `expires_at`); belum ada mutasi saldo. |
| *(Baru)* | Pelanggan checkout memilih Saldo Dompet & saldo mencukupi | `PAID` | **YA** | Mutasi ledger `CHECKOUT_DEBIT` langsung terbit berstatus `POSTED`. |
| `AWAITING_PAYMENT` | Pelanggan mengunggah bukti bayar sebelum timer habis | `PENDING_VERIFICATION` | **YA** | Bukti bayar dibuat berstatus `PENDING`; slot tetap aman tertahan. |
| `AWAITING_PAYMENT` | Waktu habis, ATAU pelanggan klik batalkan mandiri | `CANCELLED` | **TIDAK** | `active_slot_key` jadi `NULL`, slot langsung dilepas, `cancel_reason` disimpan. |
| `AWAITING_PAYMENT` | Pelanggan beralih membayar via Saldo Dompet yang mencukupi | `PAID` | **YA** | Metode berganti; mutasi ledger `CHECKOUT_DEBIT` didebit seketika. |
| `PENDING_VERIFICATION` | Admin menyetujui mutasi bank dan bukti bayar valid | `PAID` | **YA** | Bukti menjadi `APPROVED`; kelebihan transfer masuk `PAYMENT_CREDIT`. |
| `PENDING_VERIFICATION` | Admin menyetujui mutasi, tetapi grup sudah telanjur `EXPIRED` | `REFUNDED` | **TIDAK** | Uang masuk dicatat sebagai `PAYMENT_CREDIT` (`payment_credit:proof:{id}`) ke saldo dompet. |
| `PENDING_VERIFICATION` | Admin menolak bukti saat grup masih `OPEN`/`DRAFT` (tolak < 3) | `REVISION_REQUIRED` | **YA** | Bukti menjadi `REJECTED`; timer revisi 2 jam (`revision_expires_at`) berjalan. Jika uang kurang masuk, dicatat `PAYMENT_CREDIT`. |
| `PENDING_VERIFICATION` | Admin menolak bukti saat grup berstatus `CLOSING` atau penolakan ke-3 | `CANCELLED` | **TIDAK** | Bukti menjadi `REJECTED`; order gugur permanen dan slot dilepaskan. |
| `REVISION_REQUIRED` | Pelanggan mengunggah bukti bayar perbaikan dalam 2 jam | `PENDING_VERIFICATION` | **YA** | Bukti baru dibuat berstatus `PENDING`; menunggu review admin kembali. |
| `REVISION_REQUIRED` | Waktu revisi 2 jam habis, atau pelanggan klik batalkan mandiri | `CANCELLED` | **TIDAK** | Slot langsung dilepas kembali ke pasar. |
| `REVISION_REQUIRED` | Pelanggan membayar penuh tagihan menggunakan saldo dompet | `PAID` | **YA** | Mutasi `CHECKOUT_DEBIT` diposting; order langsung berstatus lunas. |
| `PAID` | Grup berhasil diaktifkan oleh admin (`ACTIVE`) | `ACTIVE` | **YA** | Akses di Credential Vault dibuka di server; hak garansi berlaku. |
| `PAID` | Grup menjadi `EXPIRED` atau dibatalkan sistem/admin (`CANCELLED`) | `REFUNDED` | **TIDAK** | Mutasi ledger `REFUND` 100% ke saldo dompet dengan `idempotency_key = refund:order:{id}`. |
| `ACTIVE` | Masa aktif grup berakhir (`ends_at` terlewati normal) | `COMPLETED` | **TIDAK** | Layanan selesai paripurna; endpoint Credential Vault ditutup. |
| `ACTIVE` | Terjadi force majeure akun vendor yang disetujui refund oleh admin | `REFUNDED` | **TIDAK** | Sistem/admin menerbitkan mutasi ledger `REFUND` prorata/penuh ke dompet. |

---

## 4.3 State Machine Bukti Bayar / Payment Proof (3 Status & Dual-FK)
Entitas `payment_proofs` merepresentasikan berkas fisik bukti transfer bank yang disimpan di direktori privat server. Mendukung **2 jenis transaksi** lewat skema **Dual-FK Nullable**:
- Untuk pembayaran order: `order_id` terisi, `wallet_transaction_id = NULL`.
- Untuk top-up saldo dompet: `wallet_transaction_id` terisi, `order_id = NULL`.

### 3 Status Bukti Bayar:
1. `PENDING`: Berkas baru diunggah pelanggan, menunggu diperiksa admin.
2. `APPROVED`: Diverifikasi valid dan cocok dengan mutasi rekening bank resmi.
3. `REJECTED`: Ditolak admin karena buram, struk salah, atau nominal kurang.

### Aturan Ketat Pengelolaan Bukti Bayar:
1. **Penyimpanan Privat & Validasi:** Disimpan di `storage/app/private/payment-proofs/` dengan nama UUID, ekstensi JPG/PNG/WEBP/PDF maks 2 MB, diakses admin melalui endpoint blob terproteksi.
2. **Deteksi Duplikasi Berkas (`file_hash` + Badge `DUPLICATE_HASH`):** Saat upload, sistem menghitung hash SHA-256. Jika hash pernah tercatat sebelumnya, sistem menandai `is_duplicate_hash = true` dan **menampilkan badge peringatan merah `DUPLICATE_HASH`** di antrean admin (tidak langsung menolak upload agar kasus edge revisi tetap bisa diproses setelah admin cek mutasi bank).
3. **Siklus Revisi (2 Jam, Maks 3x Tolak):** Penolakan ke-1 dan ke-2 saat grup `OPEN`/`DRAFT` membuka revisi 2 jam. Penolakan ke-3 atau penolakan saat grup `CLOSING` langsung membatalkan order (`CANCELLED`).

---

## 4.4 State Machine Mutasi Dompet / Wallet Ledger (3 Status & 5 Jenis Mutasi)
Seluruh pergerakan moneter di `wallet_transactions` dikawal kolom **`idempotency_key` (UNIQUE)** dan aturan perubahan status ketat:
- **`PENDING`:** Khusus pengajuan `TOPUP` manual dengan bukti bayar. **Hanya boleh berubah SEKALI** menjadi `POSTED` atau `REJECTED`.
- **`POSTED`:** Mutasi finansial sah yang telah memutasi `users.balance` secara atomik. **BERSIFAT IMMUTABLE FINAL** — dilarang keras di-`UPDATE` atau di-`DELETE`.
- **`REJECTED`:** Pengajuan top-up yang ditolak admin. Bersifat final dan tidak mengubah `users.balance`.

### 5 Jenis Mutasi Dompet:
| No | Jenis Mutasi | Arah | Pemicu Transaksi Sistem | Contoh `idempotency_key` | Status |
|:--:|:---|:---:|:---|:---|:---:|
| 1 | `TOPUP` | **CREDIT (+)** | Pelanggan transfer bank untuk top-up dompet, diverifikasi admin. | `topup:tx:{uuid}` | `PENDING` -> `POSTED`/`REJECTED` |
| 2 | `CHECKOUT_DEBIT` | **DEBIT (-)** | Pelanggan membayar lunas order menggunakan saldo dompet. | `debit:order:{order_id}` | Langsung `POSTED` |
| 3 | `REFUND` | **CREDIT (+)** | Pengembalian dana otomatis 100% akibat grup `EXPIRED`/`CANCELLED`. | `refund:order:{order_id}` | Langsung `POSTED` |
| 4 | `PAYMENT_CREDIT` | **CREDIT (+)** | Uang kurang yang telanjur masuk, kelebihan transfer, atau transfer order yang sudah final. | `payment_credit:proof:{proof_id}` | Langsung `POSTED` |
| 5 | `ADJUSTMENT` | **CREDIT/DEBIT** | Koreksi administratif oleh admin via transaksi pembalik baru + `audit_logs`. | `adj:{uuid}` | Langsung `POSTED` |

---

# Bab 5: Matriks Antisipasi Case Study & Edge Cases (30 Skenario Komprehensif)

## 5.1 Matriks Evaluasi Edge Case (Tabel Master 30 Kasus Nyata)
| No | Kategori | Skenario Masalah / Kejadian Ekstrem | Dampak jika Diabaikan | Solusi Workflow Final Barengan.id | Implikasi ke Database MySQL |
|:--:|:---|:---|:---|:---|:---|
| 1 | **Slot Locking** | Sisa kuota tinggal 1 slot, 2 pelanggan menekan checkout di milidetik yang sama. | Terjadi *overselling*; 2 pengguna merasa berhak atas 1 slot terakhir. | Dalam `DB::transaction()`: kunci baris grup dengan `SELECT ... FOR UPDATE`, hitung slot terpakai via `SlotCounter`, izinkan pertama, tolak kedua dengan HTTP `409 Conflict`. | `groups.capacity_snapshot`; query `lockForUpdate()` InnoDB. |
| 2 | **Slot Hoarding** | Pelanggan iseng checkout tanpa pernah mentransfer uang. | Slot tertahan sia-sia; calon pembeli asli mengira grup penuh. | Hold hanya **30 menit** (`hold_expires_at`). Cron `ExpirePaymentHolds` atau `LazyDeadlineEvaluation` langsung mengubah ke `CANCELLED` & melepas `active_slot_key`. | `orders.hold_expires_at` terindeks; `cancel_reason`. |
| 3 | **Slot Dynamic Cap** | Checkout transfer pada grup `OPEN` yang sisa `expires_at`-nya tinggal 10 menit. | Hold 30 menit melampaui deadline grup. | `hold_expires_at = min(now() + 30 menit, group.expires_at)`. Timer otomatis terpotong menjadi 10 menit. | Validasi perbandingan timestamp UTC saat buat order. |
| 4 | **Deadline vs Review** | Bukti diunggah 5 menit sebelum `expires_at`, tapi admin cek 2 jam kemudian. | User jujur dirugikan karena grup keburu `EXPIRED` & uang direfund. | Evaluasi rumus `PAID + PENDING_VERIFICATION >= capacity`. Jika terpenuhi, grup masuk `CLOSING` (tenggang 12 jam) dan pendaftaran baru ditutup. | `groups.grace_ends_at`; status `CLOSING`. |
| 5 | **Admin Kelalaian** | Admin melalaikan antrean verifikasi hingga 12 jam `CLOSING` habis. | Dana menggantung tanpa kepastian. | Dashboard admin (`AdminDashboardController`) tampilkan alert merah. Saat `grace_ends_at` lewat, Cron ubah ke `EXPIRED` dan jalankan Auto-Refund. | Index `(status, grace_ends_at)` pada `groups`. |
| 6 | **Kualitas Bukti** | Bukti struk buram atau terpotong. | Admin salah approve mutasi fiktif. | Admin klik `Reject` dengan alasan baku -> order `REVISION_REQUIRED` (waktu revisi **2 jam**, maks **3x tolak** saat `OPEN`/`DRAFT`). | `payment_proofs` (1-N ke `orders`), `orders.rejection_count`. |
| 7 | **Underpayment** | Tagihan Rp 30.000, tapi user transfer Rp 20.000. | Bisnis rugi jika dianggap lunas, atau uang user hilang. | Admin catat `amount_received = 20000` saat reject -> sistem kreditkan ke saldo (`PAYMENT_CREDIT` dengan `idempotency_key`). User top-up Rp 10.000 lalu bayar penuh via saldo. | `payment_proofs.amount_received`; `wallet_transactions.idempotency_key`. |
| 8 | **Overpayment** | Tagihan Rp 40.000, user transfer Rp 50.000. | Sengketa selisih uang di mutasi bank. | Admin approve (`PAID`), selisih lebih Rp 10.000 otomatis dikreditkan ke dompet (`PAYMENT_CREDIT`). | `idempotency_key = payment_credit:proof:{id}`. |
| 9 | **Late Transfer** | Transfer dilakukan setelah hold 30 menit habis (`CANCELLED`). | Uang masuk bank tanpa order aktif. | Dilarang menghidupkan order `CANCELLED`. Admin cocokkan mutasi bank lalu kreditkan 100% sebagai `PAYMENT_CREDIT` ke saldo dompet user. | Rekonsiliasi mutasi via `wallet_transactions`. |
| 10 | **Bukti Palsu / Reuse** | User mengunggah struk yang sama berulang kali atau memakai struk lama. | Akses gratis tanpa aliran dana masuk. | Server menghitung SHA-256 `file_hash`. Jika duplikat, sistem set `is_duplicate_hash = true` dan **menampilkan badge peringatan `DUPLICATE_HASH`** di antrean admin (tidak memblokir upload), admin tetap wajib cek mutasi bank. | `payment_proofs.file_hash` (index) & `is_duplicate_hash` (boolean). |
| 11 | **Ganti Metode Bayar** | Pilih transfer bank, lalu berubah pikiran ingin pakai saldo dompet. | User membuat 2 order ganda. | Diizinkan berganti metode dari Transfer ke Saldo selama order `AWAITING_PAYMENT` atau `REVISION_REQUIRED`, **tanpa memperpanjang timer**. | `orders.payment_method` dimutasi atomik. |
| 12 | **Pembatalan Mandiri** | User menuntut batal mandiri padahal order sudah `PAID`. | Progres grup rusak (4/5 mundur jadi 3/5). | **Tidak ada batal sukarela mandiri untuk order `PAID` di MVP.** Hanya diizinkan saat `AWAITING_PAYMENT` atau `REVISION_REQUIRED`. Darurat lewat tiket komplain. | Pengecekan status di `CheckoutService::cancelOrder()`. |
| 13 | **Request Grup Spam** | User menekan `Request Grup Baru` berkali-kali pada paket sama. | Katalog dipenuhi grup kosong sampah. | Request langsung buat grup `DRAFT` (tersembunyi). Dibatasi 1 draft aktif per user per paket via **generated column nullable `draft_key`**, sehingga user tetap bisa punya banyak grup `CANCELLED` sebelumnya. | `groups.draft_key` GENERATED ALWAYS STORED UNIQUE. |
| 14 | **Order Ganda 1 User** | User buka 2 tab dan checkout 2 slot di grup yang sama. | Monopoli kuota grup oleh 1 akun. | Dibatasi maks 1 order aktif per user per grup via **generated column nullable `active_slot_key`** (`NULL` jika batal/selesai/refund). | `orders.active_slot_key` GENERATED ALWAYS STORED UNIQUE. |
| 15 | **Perubahan Harga Katalog** | Admin menaikkan harga saat grup `OPEN` sedang berjalan. | Tagihan tidak cocok dengan kesepakatan awal. | Harga, kapasitas, durasi, dan `access_type` di-snapshot ke tabel `groups` & `orders` saat dibuat. | Kolom `*_snapshot` pada `groups` & `orders`. |
| 16 | **Double Debit Saldo** | 2 checkout paralel memakai saldo yang hanya cukup untuk 1 order. | Saldo menjadi minus. | Kunci baris user (`SELECT balance FROM users WHERE id = ? FOR UPDATE`), validasi `balance >= price` sebelum debit. | `users.balance` UNSIGNED + CHECK `balance >= 0`. |
| 17 | **Duplikasi Auto-Refund** | Cron auto-refund jalan 2 kali bersamaan. | User menerima pengembalian dana ganda. | Kolom **`idempotency_key` (UNIQUE)** pada `wallet_transactions` (misal `refund:order:{id}`). Eksekusi kedua tertolak bersih di DB. | `wallet_transactions.idempotency_key` UNIQUE. |
| 18 | **Tuntutan Tarik Tunai** | User meminta saldo refund dicairkan ke bank pribadi. | Beban kepatuhan regulasi & transfer manual. | Saldo dompet murni kredit belanja (*store credit only*), **tanpa fitur withdraw** di MVP, disetujui saat checkout. | `orders.terms_accepted_at`. |
| 19 | **Salah Approve Admin** | Admin keliru klik Approve padahal uang belum masuk mutasi bank. | Slot terisi tanpa pembayaran riil. | Koreksi sebelum `ACTIVE` hanya boleh dilakukan oleh **admin lain** (bukan penyetuju awal, tanpa role Superadmin): order batal, grup `WAITING_CREDENTIALS` kembali `OPEN` 24 jam, tercatat di `audit_logs`. | `audit_logs` + verifikasi `$admin->id !== $proof->reviewed_by`. |
| 20 | **Konflik Kepentingan** | Admin memverifikasi bukti transfer order miliknya sendiri. | Fraud akses gratis oleh oknum internal. | Validasi keras `$order->user_id !== $admin->id`. Jika sama, lempar **`403 Forbidden`** dan catat insiden di `audit_logs`. | Middleware `PreventAdminSelfVerification` / policy check. |
| 21 | **Admin Bentrok Verifikasi** | 2 admin memproses bukti yang sama di detik yang sama. | Keputusan bertabrakan atau kredit ganda. | Kunci order & proof dalam transaksi (`lockForUpdate()`), cek status wajib masih `PENDING`. | Atomic update `WHERE status = 'PENDING'`. |
| 22 | **SLA Kredensial Bobol** | Admin lupa membeli akun hingga 48 jam setelah grup penuh. | Pembeli sudah bayar tanpa menerima layanan. | Batas keras 48 jam (`credential_due_at`). Lewat 48 jam, Cron `EnforceCredentialSla` otomatis ubah grup ke `CANCELLED` & Auto-Refund 100%. | `groups.credential_due_at` + Cron 1 menit. |
| 23 | **Salah Tipe Akses** | Produk `INVITE` (Canva) diisi password shared login. | Akun admin utama bocor. | `access_type` dikunci di `plans`. `INVITE` wajib isi `invite_email` & lacak `invite_status`. `SHARED_LOGIN` pakai `credentials` + `profile_label`. | `plans.access_type`, `orders.invite_email`, `orders.profile_label`. |
| 24 | **Pembajakan Akun Bersama** | Anggota mengubah password akun shared login Netflix. | Seluruh anggota grup terkunci. | Anggota melapor lewat `complaints` (dikelola BE-1). Admin pulihkan akun, rotasi password di Vault (naikkan `version`), dan tangani pelanggar. | `complaints`, `credentials.version`, `credential_access_logs`. |
| 25 | **Kebocoran Vault di Browser** | Kredensial di-cache di `localStorage`/Zustand atau kunci dekripsi bocor ke klien. | Kredensial akun dicuri via XSS atau DevTools. | **Dekripsi wajib di server** (`Crypt::decryptString`), kirim via HTTPS hanya jika order `ACTIVE`, catat di `credential_access_logs`. Frontend set **`gcTime: 0`** tanpa simpan di Zustand/`localStorage`. | `credentials.encrypted_password`; `credential_access_logs`. |
| 26 | **Halusinasi Stok AI** | AI Chatbot mengarang sisa slot tersedia padahal sudah penuh. | Pembeli kecewa saat checkout gagal. | Chatbot memanggil `CatalogService` & `SlotCounter` real-time. Kartu rekomendasi dirender dari `recommended_plan_ids` JSON API, bukan teks bebas AI. | Endpoint `/api/v1/public/catalog/availability`. |
| 27 | **Halusinasi Janji AI** | AI Chatbot menjanjikan withdraw atau garansi di luar aturan. | Sengketa kebijakan perusahaan. | Prompt chatbot dikunci membaca tabel `faqs` resmi, tanpa akses mutasi order/saldo/vault. | Tabel `faqs` terstruktur + `ChatContextBuilder`. |
| 28 | **Halusinasi AI Generator** | AI Generator menebak harga atau mempublikasikan produk otomatis. | Produk harga ngawur tayang di publik. | Output AI hanya mengisi form `DRAFT` tanpa harga, kapasitas, durasi, atau `access_type`. Admin wajib mengisi paket & publish manual. | `products.publish_status = 'DRAFT'`, `reviewed_by`. |
| 29 | **Downtime Cron Scheduler** | Cron server mati beberapa jam sehingga order timeout tertahan. | Slot terkunci meski deadline lewat. | `LazyDeadlineEvaluation` mengecek tenggat pada setiap request API yang masuk, sementara Cron melakukan *catch-up* saat hidup kembali. | Timestamp UTC absolut di seluruh tabel. |
| 30 | **Timezone Discrepancy** | Selisih jam server vs browser menyebabkan timer countdown meleset. | Order hangus mendadak atau telat expired. | Backend & MySQL 100% UTC. API menyertakan `server_time` di root response; Frontend `CountdownContext` menyinkronkan offset terhadap `server_time`. | `APP_TIMEZONE=UTC` & format ISO 8601 UTC. |

---

# Bab 6: Batasan 2 Modul AI, Cakupan MVP UAS & Kesiapan Desain ERD

## 6.1 Batasan & Guardrails 2 Modul AI
```
       +-------------------------------------------------------------------+
       |                   BATASAN DUA MODUL KECERDASAN BUATAN             |
       +-------------------------------------------------------------------+
       |  AI MODUL 1: CUSTOMER CHATBOT (Frontpage - POST /api/v1/ai/chat)  |
       |  - Sifat: Read-Only Data Publik via ChatContextBuilder            |
       |  - Sumber: CatalogService, SlotCounter, dan tabel 'faqs'          |
       |  - Dilarang: Akses order/saldo/vault, mengarang stok/withdraw     |
       +-------------------------------------------------------------------+
       |  AI MODUL 2: PRODUCT GENERATOR (Admin - .../ai/product-draft)     |
       |  - Sifat: Human-in-the-Loop JSON Draft Generator                  |
       |  - Input: Teks atau Suara (Web Speech API di browser -> teks)     |
       |  - Output: Draft tanpa harga/kapasitas/durasi/access_type (DRAFT) |
       +-------------------------------------------------------------------+
```

## 6.2 Matriks Cakupan: MVP Solid vs Kebijakan Tertulis
| Area Fungsional | Wajib Diimplementasikan Penuh di Kode (MVP Solid UAS) | Cukup Kebijakan Tertulis / Manual |
|:---|:---|:---|
| **Slot & Order** | Atomic lock (`SELECT ... FOR UPDATE`), `draft_key`, `active_slot_key`, hold 30m, 1 order aktif/grup. | Antrean *Waitlist* & *cooldown* spam timeout berulang. |
| **Tenggat & Otomasi** | 7 Cron Commands 1 menit, `CLOSING` 12 jam, Auto-Refund idempoten (`idempotency_key`), `LazyDeadlineEvaluation`. | Eskalasi WhatsApp/Email otomatis ke admin. |
| **Pembayaran & Bukti** | Upload privat (Order & Top-Up via Dual-FK), `DUPLICATE_HASH` badge, revisi 2 jam maks 3x, nominal kurang/lebih. | Integrasi Payment Gateway & mutasi bank otomatis. |
| **Dompet (Ledger)** | Immutable ledger (`PENDING` -> `POSTED`/`REJECTED`), atomic debit `balance >= 0`, kredit belanja. | Fitur penarikan tunai (*withdraw*) ke rekening bank. |
| **Credential Vault** | Server-side AES-256 decrypt (`Crypt::decryptString`), `credential_access_logs`, `gcTime: 0`, `INVITE` vs `SHARED_LOGIN`. | Integrasi API resmi vendor untuk auto-invite. |
| **Komplain & Notifikasi** | CRUD tiket `complaints` sederhana (BE-1/FE-1/FE-2), notifikasi `react-hot-toast` + banner dinamis (tanpa tabel `notifications`). | Hitung prorata otomatis menit-per-menit & sistem ticketing multi-tier. |
| **Otorisasi & Audit** | 2 role (`customer`, `admin` tanpa Superadmin), blokir self-approve `403`, `audit_logs` read-only. | Matriks RBAC multi-level kompleks. |
| **2 Modul AI** | Chatbot RAG read-only + Product Generator JSON `DRAFT` + Web Speech API + `FakeAiClient` cadangan demo. | Analitik sentimen chat & auto-generate gambar banner. |

## 6.3 8 Skenario Demo Wajib untuk Pengujian Dosen
1. **Rebutan Slot Terakhir:** 2 browser checkout bersamaan pada grup sisa 1 slot -> tepat 1 berhasil, 1 ditolak `409 Conflict`.
2. **Checkout Instan Saldo Dompet:** Bayar pakai saldo -> `CHECKOUT_DEBIT` langsung `POSTED`, order langsung `PAID`.
3. **Penolakan Bukti & Revisi 2 Jam:** Admin reject bukti -> muncul alasan + countdown revisi 2 jam di halaman bayar.
4. **Pelepasan Slot Timeout:** Hold habis waktu (mode demo 1–2 menit) -> order `CANCELLED`, slot kembali terbuka.
5. **Penyelamatan Masa Tenggang `CLOSING`:** Bukti masuk sebelum `expires_at`, di-approve saat `CLOSING` -> grup lanjut `WAITING_CREDENTIALS`.
6. **Auto-Refund Idempoten:** Grup gagal -> jalankan `barengan:process-refunds` 2x berturut-turut -> saldo hanya bertambah 1x berkat `idempotency_key`.
7. **Pengamanan Credential Vault:** Terkunci saat `WAITING_CREDENTIALS`; saat `ACTIVE`, server mendekripsi & mengirim via HTTPS + tercatat di `credential_access_logs`.
8. **Pemblokiran Self-Approve Admin:** Admin checkout di frontpage lalu coba approve ordernya sendiri di backpage -> ditolak `403 Forbidden` & tercatat di `audit_logs`.

## 6.4 Catatan Kepatuhan Terms of Service (ToS) & Akun Demo Fiktif
Seluruh akun penyedia layanan, nomor rekening bank, transaksi keuangan, dan kredensial yang digunakan dalam demonstrasi proyek UAS Barengan.id merupakan **data simulasi/fiktif (*sandbox*)**. Apabila sistem ini dikembangkan menuju tahap komersialisasi publik di masa depan, pengelolaan saldo dompet serta kepatuhan terhadap *Terms of Service* masing-masing vendor resmi dan regulasi penyelenggaraan uang elektronik (BI/OJK) wajib ditinjau secara hukum.

## 6.5 Daftar Domain Bisnis, 13 Entitas Final & Pembagian Kepemilikan Tim
```
+-----------------------------------------------------------------------------------+
|          13 ENTITAS FINAL MY-SQL & PEMBAGIAN KEPEMILIKAN TIM BARENGAN.ID          |
+-----------------------------------------------------------------------------------+
|  [LEADER] : users                                                                 |
|  [BE-1]   : audit_logs, categories, products, plans, faqs, complaints             |
|             (+ AuthController, PublicCatalogController, AdminDashboardController) |
|  [BE-2]   : groups, orders, wallet_transactions, payment_proofs,                  |
|             credentials, credential_access_logs (+ 7 Cron Commands)               |
+-----------------------------------------------------------------------------------+
```
Spesifikasi kolom eksak, tipe data, generated columns, dan relasi seluruh 13 tabel tersebut dikunci secara definitif dalam dokumen **`docs/erd.md`**.
