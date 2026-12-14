# Panduan Instalasi Lokal Barengan.id

Panduan ini disusun untuk menyiapkan proyek Barengan.id dari *fresh clone* hingga dapat dijalankan secara lokal pada **Windows (Laragon)** maupun **Linux/macOS**.

## 1. Prasyarat
- PHP `>= 8.3` dengan ekstensi `bcmath`, `fileinfo`, `mbstring`, `openssl`, `pdo_mysql`, `pdo_sqlite`
- Composer `>= 2.7`
- Node.js `>= 20` & npm `>= 10`
- MySQL `>= 8.0` (service aktif di port `3306`)
- Git

## 2. Langkah Instalasi Backend (Laravel 13)
```bash
git clone https://github.com/sumestawsome/barengan.id.git
cd barengan.id/backend
composer install
```

Salin file environment:
- **Windows PowerShell:** `Copy-Item .env.example .env`
- **Linux / macOS / Git Bash:** `cp .env.example .env`

Buat database MySQL kosong bernama `barengan_db` (misalnya melalui HeidiSQL / MySQL CLI):
```sql
CREATE DATABASE barengan_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Sesuaikan nilai `DB_*` pada `backend/.env`, pastikan `APP_TIMEZONE=UTC` dan `AI_DRIVER=fake` (jika belum memiliki API key LLM), lalu jalankan:
```bash
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
```

Jalankan backend & scheduler:
```bash
# Terminal 1
php artisan serve --host=127.0.0.1 --port=8000

# Terminal 2
php artisan schedule:work
```

## 3. Langkah Instalasi Frontend (React 19 + Vite 8)
```bash
cd ../frontend
npm ci
npm run dev
```
Jika port backend berbeda dari `http://localhost:8000/api/v1`, buat file `frontend/.env`:
```env
VITE_API_URL=http://127.0.0.1:8000/api/v1
```

## 4. Verifikasi Cepat
1. Health check API: `GET http://127.0.0.1:8000/api/v1/health` → HTTP `200`.
2. Katalog publik: `GET http://127.0.0.1:8000/api/v1/public/products` → HTTP `200`.
3. Buka `http://localhost:5173` dan login dengan akun demo `admin@barengan.id` / `password123` atau `budi@barengan.id` / `password123`.

## 5. Catatan Troubleshooting Windows
- Jika `composer install` terasa lambat saat tahap *autoload generation*, hal tersebut umumnya disebabkan pemindaian real-time Windows Defender terhadap direktori `vendor/`. Menambahkan folder proyek ke pengecualian Defender mempercepat proses secara signifikan.
- Jangan menjalankan `php artisan migrate:fresh --seed --seeder=DemoScenarioSeeder` terhadap `barengan_db` (diblokir otomatis oleh seeder); gunakan database demo terpisah seperti `barengan_demo`.
