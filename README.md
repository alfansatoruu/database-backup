# Arsip: Database Backup Management

Aplikasi web untuk mengelola backup database. Dibuat dengan React dan Vite, responsif, dengan animasi halus.

## Video Demo

<video src="src/assets/video/demo.gif" controls muted width="100%"></video>

Video tidak tampil? [Klik di sini untuk menontonnya](src/assets/video/demo.gif).

## Fitur

- **Ringkasan**: backup terakhir, tingkat keberhasilan, total penyimpanan, dan grafik 14 hari terakhir.
- **Backup**: cari dan filter backup, buat backup baru dengan progress bar, serta unduh, restore, dan hapus dengan konfirmasi.
- **Jadwal**: atur jadwal backup otomatis dengan saklar aktif/nonaktif.
- **Responsif**: nyaman dipakai di desktop, tablet, dan ponsel.

## Menjalankan

Butuh Node.js 18 atau lebih baru.

```bash
npm install
npm run dev
```

Untuk build produksi:

```bash
npm run build
npm run preview
```

## Struktur Folder

```
.
├── assets/
│   └── video/
│       └── demo.mp4
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   └── styles.css
├── index.html
├── package.json
└── vite.config.js
```

## Catatan

Data pada aplikasi ini adalah contoh dan disimpan di memori, jadi hilang saat halaman di-refresh. Hubungkan fungsi di `src/App.jsx` ke API backend untuk penggunaan nyata.