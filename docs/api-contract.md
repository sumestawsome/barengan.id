# Barengan.id — Kontrak REST API (`/api/v1/*`)
**Versi:** 1.0.0 (Final Locked Contract) | **Base URL:** `http://localhost:8000/api/v1` | **Auth:** Laravel Sanctum Bearer Token

Dokumen ini merupakan kontrak antarmuka resmi antara **Backend (BE-1, BE-2, Leader)** dan **Frontend (FE-1, FE-2, Leader)**. FE-1 dan FE-2 dapat langsung membangun UI dan *mock response* menggunakan struktur JSON di bawah ini tanpa perlu menunggu backend selesai.

---

## 1. Standar Envelope Response, Pagination & Error

### A. Format Sukses Standar (Selalu Menyertakan `server_time` di Root)
Seluruh timestamp wajib berformat **ISO 8601 UTC** (akhiran `Z`). Frontend (`CountdownContext`) menggunakan `server_time` untuk menyinkronkan timer countdown.

```json
{
  "status": "success",
  "message": "Data berhasil dimuat.",
  "data": { },
  "meta": null,
  "server_time": "2026-11-28T06:00:00Z"
}
```

### B. Format Pagination Standar Laravel
```json
{
  "status": "success",
  "message": "Daftar produk berhasil dimuat.",
  "data": [ ],
  "meta": {
    "current_page": 1,
    "last_page": 3,
    "per_page": 12,
    "total": 30
  },
  "server_time": "2026-11-28T06:00:00Z"
}
```

### C. Format Error Standar (`401`, `403`, `409`, `422`)
| HTTP Code | Kasus Penggunaan | Contoh Response JSON |
|:---:|:---|:---|
| **401** | Token tidak ada / kedaluwarsa | `{"status":"error","message":"Unauthenticated. Silakan login kembali.","errors":null,"server_time":"2026-11-28T06:00:00Z"}` |
| **403** | Bukan role admin, bukan pemilik order, atau **Admin Self-Approve** | `{"status":"error","message":"Admin dilarang memverifikasi order miliknya sendiri.","errors":{"code":"SELF_APPROVE_FORBIDDEN"},"server_time":"2026-11-28T06:00:00Z"}` |
| **409** | Slot penuh (*race condition*), double order di grup sama, atau sudah ada draft | `{"status":"error","message":"Maaf, kuota grup baru saja penuh.","errors":{"code":"GROUP_SLOT_FULL"},"server_time":"2026-11-28T06:00:00Z"}` |
| **422** | Validasi input gagal atau aturan state machine ditolak | `{"status":"error","message":"Validasi gagal.","errors":{"invite_email":["Email tujuan undangan wajib diisi untuk produk INVITE."]},"server_time":"2026-11-28T06:00:00Z"}` |

---

## 2. Daftar Lengkap Endpoint & Kepemilikan

### 2.1 Wilayah BE-1 (Auth, Public Catalog, Master CRUD, Complaints, Dashboard, Audit)
| Method | Endpoint | Akses | File Route | Keterangan |
|:---|:---|:---:|:---|:---|
| `POST` | `/auth/register` | Publik | `auth.php` | Register akun baru (`role` dipaksa `customer`) |
| `POST` | `/auth/login` | Publik | `auth.php` | Login Sanctum (return `token` + `user`) |
| `GET` | `/auth/me` | Auth | `auth.php` | Profil & `balance` terkini |
| `POST` | `/auth/logout` | Auth | `auth.php` | Hapus token saat ini |
| `GET` | `/public/categories` | Publik | `catalog.php` | Daftar kategori + jumlah produk `PUBLISHED` |
| `GET` | `/public/products` | Publik | `catalog.php` | Filter `?category=&search=&access_type=&page=` |
| `GET` | `/public/products/{slug}` | Publik | `catalog.php` | Detail produk + plans + faqs + grup `OPEN` (via `SlotCounter`) |
| `GET` | `/public/catalog/availability` | Publik | `catalog.php` | Ringkasan real-time stok slot (dipakai AI Chatbot & polling) |
| `GET` | `/public/faqs` | Publik | `catalog.php` | Daftar FAQ resmi |
| `GET` | `/complaints` | Customer | `admin-master.php` | Daftar tiket komplain milik customer |
| `POST` | `/complaints` | Customer | `admin-master.php` | Buat tiket komplain baru |
| `GET` | `/admin/dashboard` | Admin | `admin-master.php` | Ringkasan statistik + jumlah alert `CLOSING` & `SLA` |
| `CRUD` | `/admin/categories` | Admin | `admin-master.php` | `GET`, `POST`, `PUT /{id}`, `DELETE /{id}` |
| `CRUD` | `/admin/products` | Admin | `admin-master.php` | `GET`, `POST`, `POST /{id}` (`_method=PUT` utk upload file), `DELETE /{id}` |
| `CRUD` | `/admin/plans` | Admin | `admin-master.php` | `GET`, `POST`, `PUT /{id}`, `DELETE /{id}` |
| `CRUD` | `/admin/faqs` | Admin | `admin-master.php` | `GET`, `POST`, `PUT /{id}`, `DELETE /{id}` |
| `GET` | `/admin/complaints` | Admin | `admin-master.php` | Daftar seluruh tiket komplain |
| `PATCH` | `/admin/complaints/{id}` | Admin | `admin-master.php` | Balas (`admin_reply`) & ubah status (`RESOLVED`/`CLOSED`) |
| `GET` | `/admin/audit-logs` | Admin | `admin-master.php` | Log aksi sensitif (read-only pagination) |

### 2.2 Wilayah BE-2 (Groups, Checkout, Orders, Payment Proofs, Wallet, Vault, Operations)
| Method | Endpoint | Akses | File Route | Keterangan |
|:---|:---|:---:|:---|:---|
| `GET` | `/groups/{id}` | Publik/Auth | `transactions.php` | Progres kuota grup (`paid_count`, `locked_count`, `remaining_slots`) |
| `POST` | `/groups/request` | Customer | `transactions.php` | Request grup baru (`DRAFT`) + otomatis buat order peserta #1 |
| `POST` | `/checkout` | Customer | `transactions.php` | Checkout ke grup `OPEN` (atomic `lockForUpdate()`) |
| `GET` | `/orders` | Customer | `transactions.php` | Daftar order user (`?status=`) |
| `GET` | `/orders/{id}` | Customer | `transactions.php` | Detail order + riwayat bukti bayar + progres grup |
| `POST` | `/orders/{id}/cancel` | Customer | `transactions.php` | Batal mandiri (HANYA jika `AWAITING_PAYMENT`/`REVISION_REQUIRED`) |
| `POST` | `/orders/{id}/switch-to-wallet` | Customer | `transactions.php` | Ganti metode Transfer ke Saldo (tanpa tambah timer) |
| `POST` | `/payment-proofs` | Customer | `transactions.php` | Upload/revisi bukti transfer order (`multipart/form-data`) |
| `GET` | `/wallet` | Customer | `transactions.php` | Saldo & riwayat mutasi ledger (`wallet_transactions`) |
| `POST` | `/wallet/topup` | Customer | `transactions.php` | Ajukan top-up saldo + upload bukti (`multipart/form-data`) |
| `GET` | `/vault/orders/{orderId}` | Customer | `transactions.php` | Akses Vault (server decrypt `Crypt::decryptString` jika `ACTIVE`) |
| `GET` | `/admin/verifications` | Admin | `admin-ops.php` | Antrean bukti bayar order (urut FIFO tenggat + flag `is_duplicate_hash`) |
| `POST` | `/admin/verifications/{proofId}/approve` | Admin | `admin-ops.php` | Setujui bukti + input `amount_received` (blokir self-approve `403`) |
| `POST` | `/admin/verifications/{proofId}/reject` | Admin | `admin-ops.php` | Tolak bukti + alasan baku (opsi `amount_received` utk kurang bayar) |
| `GET` | `/admin/topups` | Admin | `admin-ops.php` | Antrean bukti top-up saldo `PENDING` |
| `POST` | `/admin/topups/{walletTxId}/verify` | Admin | `admin-ops.php` | Approve/Reject top-up (`PENDING` -> `POSTED`/`REJECTED`) |
| `GET` | `/admin/proofs/{proofId}/image` | Admin | `admin-ops.php` | Stream gambar privat dari `storage/app/private` |
| `GET` | `/admin/groups` | Admin | `admin-ops.php` | Daftar semua grup (`?status=`) |
| `POST` | `/admin/groups` | Admin | `admin-ops.php` | Admin membuat grup `OPEN` manual |
| `GET` | `/admin/groups/{id}` | Admin | `admin-ops.php` | Detail grup & daftar peserta/order untuk provisioning |
| `POST` | `/admin/groups/{id}/cancel` | Admin | `admin-ops.php` | Batalkan grup darurat (wajib alasan + trigger auto-refund) |
| `POST` | `/admin/groups/{id}/correct-approval` | Admin | `admin-ops.php` | Koreksi salah approve sebelum `ACTIVE` (wajib **admin lain**) |
| `POST` | `/admin/orders/{orderId}/reconcile-late-transfer` | Admin | `admin-ops.php` | Rekonsiliasi transfer terlambat pada order `CANCELLED` (`PAYMENT_CREDIT` idempoten per `bank_reference`) |
| `POST` | `/admin/wallets/{userId}/adjustments` | Admin | `admin-ops.php` | Posting mutasi `ADJUSTMENT` (`CREDIT`/`DEBIT`) immutable berbasis BCMath + audit log |
| `POST` | `/admin/provisioning/{groupId}/credentials` | Admin | `admin-ops.php` | Simpan/rotasi akun `SHARED_LOGIN` & `profile_label` |
| `PATCH` | `/admin/provisioning/orders/{orderId}/invite` | Admin | `admin-ops.php` | Tandai undangan `INVITE` menjadi `SENT`/`FAILED` |
| `POST` | `/admin/provisioning/{groupId}/activate` | Admin | `admin-ops.php` | Aktivasi grup -> `ACTIVE` (terkunci jika data akses belum lengkap) |

### 2.3 Wilayah LEADER (2 Modul AI — Plug-and-Play)
| Method | Endpoint | Akses | File Route | Keterangan |
|:---|:---|:---:|:---|:---|
| `POST` | `/ai/chat` | Publik (Throttle) | `ai.php` | AI Chatbot Frontpage (read-only katalog & `faqs`) |
| `POST` | `/admin/ai/product-draft` | Admin (Throttle) | `ai.php` | AI Product & SEO Generator (JSON `DRAFT` tanpa harga/kapasitas) |

---

## 3. Contoh JSON Request & Response Endpoint Utama

### 3.1 `POST /api/v1/auth/login` `[BE-1]`
**Request:**
```json
{
  "email": "budi@example.com",
  "password": "password123"
}
```
**Response (`200 OK`):**
```json
{
  "status": "success",
  "message": "Login berhasil.",
  "data": {
    "token": "1|SanctumBearerTokenContoh987654",
    "user": {
      "id": 2,
      "name": "Budi Santoso",
      "email": "budi@example.com",
      "phone": "08123456789",
      "role": "customer",
      "balance": "150000.00"
    }
  },
  "meta": null,
  "server_time": "2026-11-28T06:00:00Z"
}
```

### 3.2 `GET /api/v1/public/products/{slug}` `[BE-1]`
**Response (`200 OK`):**
```json
{
  "status": "success",
  "message": "Detail produk berhasil dimuat.",
  "data": {
    "id": 1,
    "category": { "id": 1, "name": "Desain", "slug": "desain" },
    "name": "Canva Pro Team",
    "slug": "canva-pro-team",
    "thumbnail_url": "http://localhost:8000/storage/products/canva.png",
    "short_description": "Akses ribuan template dan fitur Magic Studio Canva.",
    "description": "Patungan legal tim resmi Canva Pro...",
    "usage_guide": "Siapkan email akun Canva pribadi Anda. Undangan dikirim ke inbox.",
    "publish_status": "PUBLISHED",
    "meta_title": "Patungan Canva Pro Team Legal | Barengan.id",
    "meta_description": "Gabung patungan Canva Pro Team aman bergaransi di Barengan.id.",
    "plans": [
      {
        "id": 1,
        "name": "1 Bulan",
        "duration_days": 30,
        "capacity": 5,
        "price_per_slot": "25000.00",
        "access_type": "INVITE",
        "open_groups": [
          {
            "id": 10,
            "code": "GRP-CNV-010",
            "status": "OPEN",
            "capacity": 5,
            "paid_count": 3,
            "locked_count": 4,
            "remaining_slots": 1,
            "expires_at": "2026-12-01T06:00:00Z"
          }
        ]
      }
    ],
    "faqs": [
      {
        "id": 1,
        "question": "Apakah proyek desain saya terlihat anggota lain?",
        "answer": "Tidak jika Anda menyimpannya di folder pribadi akun Anda."
      }
    ]
  },
  "meta": null,
  "server_time": "2026-11-28T06:00:00Z"
}
```

### 3.3 `POST /api/v1/checkout` & `POST /api/v1/groups/request` `[BE-2]`
**Request (`POST /api/v1/checkout`):**
```json
{
  "group_id": 10,
  "payment_method": "BANK_TRANSFER",
  "invite_email": "budi.canva@gmail.com",
  "terms_accepted": true,
  "idempotency_key": "chk-550e8400-e29b-41d4-a716-446655440000"
}
```
*(Untuk `POST /api/v1/groups/request`, ganti `group_id` dengan `"plan_id": 1`)*

**Response (`201 Created`):**
```json
{
  "status": "success",
  "message": "Slot berhasil dikunci. Selesaikan pembayaran sebelum batas waktu.",
  "data": {
    "id": 45,
    "order_code": "ORD-20261128-0045",
    "group_id": 10,
    "group_status": "OPEN",
    "status": "AWAITING_PAYMENT",
    "payment_method": "BANK_TRANSFER",
    "price_snapshot": "25000.00",
    "invite_email": "budi.canva@gmail.com",
    "hold_expires_at": "2026-11-28T06:30:00Z",
    "rejection_count": 0
  },
  "meta": null,
  "server_time": "2026-11-28T06:00:00Z"
}
```

### 3.4 `POST /api/v1/payment-proofs` `[BE-2]`
**Request (`multipart/form-data`):**
- `order_id`: `45`
- `amount_declared`: `25000`
- `proof_file`: *(File JPG/PNG/WEBP/PDF maks 2 MB)*

**Response (`201 Created`):**
```json
{
  "status": "success",
  "message": "Bukti pembayaran berhasil diunggah. Menunggu verifikasi admin.",
  "data": {
    "proof_id": 18,
    "order_id": 45,
    "order_status": "PENDING_VERIFICATION",
    "proof_status": "PENDING",
    "is_duplicate_hash": false
  },
  "meta": null,
  "server_time": "2026-11-28T06:10:00Z"
}
```

### 3.5 `POST /api/v1/admin/verifications/{proofId}/approve` & `.../reject` `[BE-2]`
**Request Approve:**
```json
{
  "amount_received": 30000
}
```
**Response Approve (`200 OK` — contoh nominal transfer lebih):**
```json
{
  "status": "success",
  "message": "Pembayaran disetujui. Kelebihan Rp 5.000 dikreditkan ke saldo customer.",
  "data": {
    "order_id": 45,
    "order_status": "PAID",
    "group_status": "WAITING_CREDENTIALS",
    "overpayment_credited": "5000.00"
  },
  "meta": null,
  "server_time": "2026-11-28T06:20:00Z"
}
```

**Request Reject:**
```json
{
  "rejection_reason": "NOMINAL_KURANG",
  "amount_received": 20000,
  "note": "Transfer masuk Rp 20.000, kurang Rp 5.000 dari tagihan."
}
```
**Response Reject (`200 OK`):**
```json
{
  "status": "success",
  "message": "Bukti ditolak. Nominal masuk Rp 20.000 dikreditkan sebagai saldo PAYMENT_CREDIT.",
  "data": {
    "order_id": 45,
    "order_status": "REVISION_REQUIRED",
    "revision_expires_at": "2026-11-28T08:20:00Z",
    "rejection_count": 1,
    "payment_credit_posted": "20000.00"
  },
  "meta": null,
  "server_time": "2026-11-28T06:20:00Z"
}
```

### 3.6 `GET /api/v1/vault/orders/{orderId}` `[BE-2]`
**Response (`200 OK` — khusus Order `ACTIVE`, didekripsi di server):**
```json
{
  "status": "success",
  "message": "Akses kredensial berhasil dimuat.",
  "data": {
    "order_id": 45,
    "access_type": "SHARED_LOGIN",
    "group_status": "ACTIVE",
    "starts_at": "2026-11-28T10:00:00Z",
    "ends_at": "2026-12-28T10:00:00Z",
    "credentials": {
      "account_email": "netflix.grup10@barengan-demo.id",
      "password": "DemoPass#2026!PlaintextFromServer",
      "profile_label": "Profil 2",
      "notes": "Gunakan khusus Profil 2. Dilarang mengubah password akun."
    },
    "invite_info": null
  },
  "meta": null,
  "server_time": "2026-11-28T10:05:00Z"
}
```

### 3.7 `GET /api/v1/admin/dashboard` `[BE-1]`
**Response (`200 OK`):**
```json
{
  "status": "success",
  "message": "Statistik dashboard admin dimuat.",
  "data": {
    "pending_order_proofs_count": 4,
    "pending_topup_proofs_count": 2,
    "closing_groups_count": 1,
    "waiting_credentials_count": 2,
    "sla_warning_groups_count": 1,
    "open_complaints_count": 3,
    "active_groups_count": 6
  },
  "meta": null,
  "server_time": "2026-11-28T12:00:00Z"
}
```

### 3.8 Kontrak 2 Modul AI `[LEADER]`
**`POST /api/v1/ai/chat` (Request & Response):**
```json
// Request
{
  "message": "Canva Pro yang 1 bulan masih ada slot?",
  "history": [
    { "role": "user", "content": "Halo" },
    { "role": "assistant", "content": "Halo! Ada yang bisa saya bantu soal paket patungan?" }
  ]
}
// Response (200 OK)
{
  "status": "success",
  "message": "OK",
  "data": {
    "reply": "Canva Pro Team 1 Bulan (Rp 25.000/slot) saat ini memiliki 1 grup OPEN dengan sisa 1 slot. Klik kartu paket di bawah untuk bergabung!",
    "recommended_plan_ids": [1],
    "fallback": false
  },
  "meta": null,
  "server_time": "2026-11-28T06:00:00Z"
}
```

**`POST /api/v1/admin/ai/product-draft` (Request & Response — Tanpa Harga/Kapasitas/`access_type`):**
```json
// Request
{
  "prompt": "Buatkan draft produk CapCut Pro untuk kreator video TikTok",
  "category_id": 1
}
// Response (200 OK)
{
  "status": "success",
  "message": "Draft produk berhasil dihasilkan. Lengkapi paket & publish manual.",
  "data": {
    "name": "CapCut Pro",
    "slug": "capcut-pro",
    "short_description": "Editing video profesional tanpa watermark dengan efek AI lengkap.",
    "description": "Nikmati seluruh fitur CapCut Pro secara patungan aman...",
    "usage_guide": "Login menggunakan akun yang disediakan pada menu Credential Vault setelah grup aktif.",
    "faqs": [
      { "question": "Apakah bebas watermark?", "answer": "Ya, seluruh ekspor video bebas watermark." },
      { "question": "Bisa dipakai di HP dan PC?", "answer": "Bisa sesuai ketentuan profil yang dialokasikan." }
    ],
    "meta_title": "Patungan CapCut Pro Murah & Aman | Barengan.id",
    "meta_description": "Langganan CapCut Pro hemat lewat sistem patungan pre-order Barengan.id."
  },
  "meta": null,
  "server_time": "2026-11-28T06:00:00Z"
}
```
