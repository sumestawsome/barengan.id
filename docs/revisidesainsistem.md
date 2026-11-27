Kesepakatan terkunci. Arah visual **Barengan.id** berubah menjadi **Clean Flat, Family-Friendly & High-Trust**—jauh lebih ramah untuk layanan patungan bersama dibanding gaya brutalist yang kaku.

Berikut rangkuman spesifikasi *Design System* yang sudah disepakati bersama **Prompt Antigravity** yang sudah disesuaikan 100% dengan pilihanmu.

---

### 1. Kontrak Design System Final: *"Clean Trust-Blue & Friendly Rounded"*

| Token Desain | Spesifikasi Terkunci | Implementasi Tailwind |
| --- | --- | --- |
| **Permukaan & Garis** | Clean Flat tanpa bayangan (`shadow-none`). Pemisahan kontainer mengandalkan kontras permukaan putih di atas canvas abu-abu lembut dan garis tipis `1px`. | Canvas: `bg-[#F4F6F9]` |



Card: `bg-white border border-slate-200` |
| **Sudut (*Border Radius*)** | Membulat ramah (*family-friendly*) dengan skala konsisten sesuai ukuran elemen. | Input & Button: `rounded-lg` (`8px`)



Card & Modal: `rounded-xl` (`12px`)



Badge & Status: `rounded-full` (Pill) |
| **Palet Warna Utama** | Dominan Putih & Slate gelap netral dengan warna kepercayaan **Deep Trust Blue `#023E8A**`. | Primary: `#023E8A` (Hover: `#022F6B`)



Soft Tint: `#EBF3FE` / `bg-[#023E8A]/10`



Ink Utama: `#0F172A` (`text-slate-900`)



Ink Sekunder: `#475569` (`text-slate-600`) |
| **Tipografi** | **Sora** sebagai font tunggal. Angka timer, harga, dan rasio slot memakai `tabular-nums` agar sejajar dan tidak bergeser saat detik berjalan tanpa perlu ganti font. | `font-sans` (`Sora`, weights 400–800)



Angka dinamis: `tabular-nums` |
| **Tombol & Input** | Teks natural (*Sentence Case*), tinggi ramping presisi (`38px–40px`), transisi warna instan tanpa efek loncat/geser posisi. | Tinggi `md`: `h-10` (`40px`), `sm`: `h-8` (`32px`)



Hover: `transition-colors duration-150` |
| **Badge & 16 Status** | *Soft Tinted Pill Badge*: latar pastel lembut (`10–15%` opacity), teks gelap senada yang kontras, tanpa garis luar tebal, font **Sora** `font-semibold`. | `rounded-full px-2.5 py-0.5 text-xs font-semibold` (tanpa `border`) |

---
### 3. Catatan Singkat Penyelarasan Dokumen & Tim

* **Update `llmfix.md` Bab 1.3:** Karena gaya visual sudah disepakati berubah dari brutalist ke **Clean Flat Friendly Rounded + Primary `#023E8A**`, ubah satu baris deskripsi styling di Bab 1.3 `llmfix.md` agar tidak ada yang mengira proyek masih memakai `rounded-none`.
* **Info ke FE-1 & FE-2:** Saat mengumumkan rilis `v0.1.0-base` di grup tim nanti, sampaikan bahwa seluruh komponen di `/dev/ui` sudah memakai tema **Clean Flat Rounded (`#023E8A` + Sora)** sehingga mereka cukup memanggil komponen dari `@/components/ui` dan `@/components/layout` tanpa membuat style manual.