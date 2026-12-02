# Ask AI: desain ulang UI minimalis

**Status:** disetujui pemilik, dengan amendemen 2026-12-02: tombol melayang tanpa tulisan/ikon
**Tanggal:** 2026-12-02
**Pemilik:** fai

## Kenapa

UI sekarang memakai pola yang paling sering muncul di produk AI generik: navy
`#0F172A`, biru terang `#2563EB`, ikon sparkle, kartu membulat, dan bayangan
berwarna. Pemilik menilai hasilnya "AI slop" dan meminta tampilan yang lebih
minimalis, plus nama baru **Ask AI**.

## Tujuan

- Nama yang terlihat di semua permukaan menjadi **Ask AI**.
- Tampilan terasa seperti alat baca yang tenang, bukan produk AI.
- Semua fungsi yang sudah ada tetap jalan: baca halaman/teks terpilih, panel
  jawaban, salin, setelan, sembunyikan tombol, mode transparan, geser, dan
  ingat posisi.
- Satu aksen warna, tanpa gradien, tanpa glassmorphism, tanpa ikon sparkle.
- Kontras teks minimal WCAG AA (4.5:1 untuk teks normal).
- Prompt default menjawab sesingkat mungkin: pilihan A/B cukup dijawab A atau B.

## Bukan tujuan

- Tidak mengubah API atau ekstraksi teks. Prompt default memang diganti sesuai
  permintaan.
- Tidak menambah dependensi, font eksternal, atau build step.
- Tidak menambah dark mode. Arah yang dipilih hanya terang.
- Tidak menghapus fitur atau mengganti alur kerja.

## Arah yang dipilih

**Paper & Ink.** Latar putih gading, teks hampir hitam, satu aksen rust gelap.
Tipografi system-ui dengan hierarki tegas. Permukaan memakai border 1px dan
bayangan tipis, bukan kartu mengambang.

Alternatif yang ditolak:

- **Graphite:** abu-arang gelap dengan aksen lime. Ditolak karena lebih dekat
  ke estetika "dark mode AI" dan lebih berat di atas halaman terang.
- **Mono:** hitam-putih tanpa aksen. Ditolak karena cenderung steril dan tidak
  punya karakter.

## Sistem visual

### Warna

| Peran | Nilai | Kontras |
|---|---|---|
| Kertas (latar) | `#F7F5F0` | - |
| Permukaan panel/kartu | `#FFFDF9` | - |
| Tinta (teks utama) | `#1C1B18` | 15.81:1 di kertas, 16.95:1 di permukaan |
| Teks sekunder | `#6B665C` | 5.24:1 di kertas, 5.62:1 di permukaan |
| Aksen rust | `#A33A1F` | 6.06:1 di kertas, 6.50:1 di permukaan |
| Teks putih di tinta | `#FFFFFF` | 17.22:1 |
| Teks putih di aksen | `#FFFFFF` | 6.60:1 |
| Error | `#B42318` | 6.03:1 di kertas |
| Sukses | `#2F6B4F` | 5.78:1 di kertas |
| Border dekoratif | `#E2DED3` | pemisah, bukan teks |
| Border input/aksi | `#8A8377` | 3.45:1 di kertas, 3.75:1 di putih |

Aksen dipakai hanya untuk: fokus, checkbox, dan status aktif. Tombol utama
memakai tinta, bukan biru.

### Tipografi

- Stack: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- Nama produk: 13px/600 di panel, 18px/650 di popup, 21px/650 di Pengaturan.
- Teks jawaban: 13.5px/1.6.
- Teks sekunder: 11.5px sampai 12.5px, warna `#6B665C`.
- Tidak ada huruf kapital semua, letter-spacing lebar, atau font dekoratif.

### Geometri dan gerak

- Tombol/input: radius 8px. Panel/kartu: radius 12px.
- Tombol melayang: lingkaran 44px, bukan pil.
- Bayangan: `0 6px 20px rgba(28,27,24,0.14)` untuk panel; tanpa glow.
- Transisi 120-160ms, hanya opacity/transform. Hormati
  `prefers-reduced-motion: reduce`.

## Komponen

### Tombol melayang

- Lingkaran 44px, latar `#1C1B18`, tanpa teks dan tanpa ikon. Hanya warna.
- Border 1px `rgba(255,255,255,0.18)`, bayangan tipis.
- Hover `#2A2823`; active `scale(0.97)`; focus-visible outline rust 2px.
- Mode transparan tetap `opacity: 0` dan tetap bisa diklik.
- `title` dihapus agar tooltip tidak membocorkan posisi saat transparan.
  `aria-label="Ask AI"` tetap ada.
- Sparkle SVG lama dihapus, tidak diganti ikon apa pun.

### Panel jawaban

```
┌──────────────────────────────┐
│ Ask AI        Salin  Setelan  × │
│                              │
│ Jawaban tampil di sini...    │
│                              │
│ Siap   ☐ Tombol transparan  Baca ulang │
└──────────────────────────────┘
```

- Permukaan `#FFFDF9`, border `#E2DED3`, radius 12px.
- Header: judul 13px/650; aksi berupa tombol teks tenang, bukan tombol abu
  tebal. Tombol tutup netral, bukan merah.
- Body: 13.5px/1.6, `aria-live="polite"`, error memakai `#B42318`.
- Footer: latar kertas, meta 11.5px, checkbox aksen rust, tombol "Baca ulang"
  bergaris tipis.
- `Escape` menutup panel saat terbuka.
- Penempatan atas/bawah dan kiri/kanan yang sudah ada tidak berubah.

### Popup

- Lebar 320px, latar kertas, padding 16px.
- Judul **Ask AI**, sub satu baris.
- Status config berupa teks biasa, bukan kotak berwarna.
- Tombol utama hitam "Baca & jelaskan"; tombol "Pengaturan" bergaris.
- Toggle "Tampilkan tombol Ask AI di halaman".
- Kotak jawaban memakai permukaan terang, bukan navy.

### Halaman Pengaturan

- Latar kertas, lebar maksimal 560px.
- Dua bagian dengan garis pemisah, bukan kartu bertumpuk: "Koneksi API" dan
  "Perilaku".
- Input putih, border `#8A8377`, radius 8px, label 12.5px/600.
- Aksi: "Simpan", "Tes koneksi", dan "Reset prompt" sebagai tombol teks.
- Feedback memakai garis kiri 2px (rust untuk error, hijau untuk sukses),
  tanpa kotak penuh warna.

### Ikon ekstensi

- 16/48/128px: kotak membulat hampir hitam dengan tanda tanya putih.
- Alasan: pada 16px monogram dua huruf tidak terbaca; tanda tanya tetap jelas
  dan sesuai nama Ask AI.
- Tidak ada sparkle, gradien, atau warna biru.

## Perubahan teks

- Prompt default di `src/core/config.js` menjadi: "Jawab sesingkat mungkin dan
  langsung ke inti. Jika pertanyaannya pilihan A atau B, cukup jawab A atau B.
  Jangan menambahkan penjelasan kecuali diminta."
- `manifest.json`: `name` dan `default_title` menjadi `Ask AI`; deskripsi
  menjadi "Baca halaman atau teks yang diblok, lalu minta penjelasan dari AI."
- Popup: judul, sub, status, tombol, dan toggle memakai nama baru.
- Pengaturan: judul dan toggle memakai nama baru.
- Panel: judul `Ask AI`; label tombol tetap "Salin", "Setelan", "Baca ulang",
  dan "Tombol transparan".
- Tidak ada em dash di teks baru.

## Kompatibilitas

- Kunci `studyAssistantConfig` dan `floatingButtonPosition` tidak berubah.
- Posisi tombol, mode transparan, dan pengaturan lama tetap terbaca.
- Versi manifest naik ke `1.2.0`.
- Perilaku drag, clamp, dan penempatan panel tidak disentuh.

## File yang disentuh

- `manifest.json`
- `popup.html`, `src/popup.js`
- `options.html`
- `src/content.js`
- `icons/icon-16.png`, `icons/icon-48.png`, `icons/icon-128.png`
- `tests/static.test.js` (nama, versi, penanda desain baru)
- Dokumen ini dan rencana implementasi

## Verifikasi

- `npm test` hijau.
- `node --check` untuk semua file JS yang berubah.
- Kontras dihitung, bukan dikira-kira.
- Tangkapan layar headless untuk panel, popup, dan Pengaturan pada lebar
  320px dan 1280px.
- Pemasangan manual di HP: tombol, panel, popup, Pengaturan, mode transparan,
  drag, dan reload.
