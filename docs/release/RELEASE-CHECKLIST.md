# Release Readiness Checklist — Barengan.id (`v1.0.0-uas`)

## Gate L-08A — Release Preparation (Dikerjakan Saat Ini)
- [x] Seluruh 24 jobdesk anggota (`BE1-01..06`, `BE2-01..06`, `FE1-01..06`, `FE2-01..06`) dan `L-01..L-07` selesai & terintegrasi di `dev` (`4695334`).
- [x] Phase 01 Security & Transaction Integrity Hotfix (PR #34) merged & terverifikasi (`36/36 PASS` SQLite & MySQL).
- [x] `README.md` final disusun berdasarkan versi aktual, env aktual, dan akun demo fiktif aktual.
- [x] `docs/release/INSTALLATION-GUIDE.md`, `UAS-DEMO-GUIDE.md`, `RELEASE-CHECKLIST.md`, dan `RELEASE-NOTES-DRAFT.md` dibuat.
- [x] Koleksi Postman konsolidasi (`barengan-uas.postman_collection.json`) & environment lokal (`barengan-local.postman_environment.json`) disiapkan tanpa BOM dan tanpa rahasia.
- [x] Fresh clone rehearsal dijalankan pada folder & database terisolasi (`wt-l08-release-rehearsal` + `barengan_l08_release_test`).
- [x] Timeline Portal tetap di `31/32` (`L-08` **belum** ditandai Done).

## Gate L-08B — Final Release (JANGAN Dieksekusi Sebelum Persetujuan Leader)
- [ ] Phase 02–07 (Business Logic Completion, Frontend Functional Fix, Backend Quality, Dynamic SEO, Visual UI/UX Polish, Final QA) selesai & terintegrasi ke `dev`.
- [ ] Release Blocker Register menunjukkan `0` BLOCKER aktif.
- [ ] Full PHPUnit SQLite PASS & Full PHPUnit MySQL PASS pada HEAD final `dev`.
- [ ] Frontend `npm run lint` PASS & `npm run build` PASS.
- [ ] Gladi resik 8 skenario demo wajib + 2 modul AI lulus penuh di laptop presentasi.
- [ ] Seluruh 5 anggota tim telah melakukan gladi resik tanya-jawab dosen.
- [ ] Final Postman export diperbarui pasca-Phase 02–07 & `README.md` final diperiksa ulang.
- [ ] Code Freeze disetujui Leader.
- [ ] Pull Request & Merge `dev → main`.
- [ ] Fresh clone final dari branch `main` berhasil bersih.
- [ ] Tag `v1.0.0-uas` & GitHub Release diterbitkan.
- [ ] Tandai `L-08` Done pada Timeline Portal (`32/32` = `100%`).
