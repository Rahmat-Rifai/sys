# Mode gambar: kirim gambar halaman ke model

**Status:** menunggu persetujuan pemilik
**Tanggal:** 2026-12-02
**Pemilik:** fai

## Kenapa

Saat ini extension hanya mengirim teks halaman. Soal yang jawabannya ada di
diagram, grafik, atau gambar (misalnya "Perhatikan Gambar 1") tidak bisa
dijawab karena model tidak pernah menerima gambarnya. Pemilik meminta mode
khusus yang mengumpulkan `<img>` di halaman, mengompresnya, lalu mengirimnya
bersama teks. Default tetap teks saja.

## Tujuan

- Default teks saja; tidak ada gambar terkirim kecuali pemilik mengaktifkan
  mode gambar.
- Pilihan `Sertakan gambar` di footer panel, perilakunya seperti toggle
  `Tombol transparan`: tersimpan dan berlaku lintas tab.
- Kumpulkan gambar dari konten utama halaman, bukan logo/nav/iklan.
- Kompres supaya ringan tapi teks diagram tetap terbaca.
- Kirim gambar ke API dalam format OpenAI vision (`image_url`).
- Jika gambar gagal diambil, teks tetap dikirim dan panel memberi catatan.
- Tidak menambah permission, dependensi, atau build step.
- Popup tetap teks saja untuk versi ini; toggle hanya ada di panel.

## Bukan tujuan

- Tidak menangkap screenshot layar. Hanya `<img>` yang ada di DOM.
- Tidak membaca `<canvas>`, CSS background, atau gambar di dalam iframe.
- Tidak melakukan OCR lokal.
- Tidak mengubah alur API teks atau memperbaiki latensi API.
- Tidak menambah pemilih gambar manual atau crop.
- Popup tidak menampilkan toggle baru dan tidak mengirim gambar pada versi ini.

## Alur pengguna

1. Panel terbuka seperti biasa. Toggle `Sertakan gambar` default mati.
2. Saat pemilik mengaktifkannya, content script mengumpulkan kandidat gambar
   dari halaman.
3. Background mengambil, memfilter, dan mengompres gambar.
4. Pesan ke model berisi teks halaman + label + gambar.
5. Footer menampilkan `Sumber: Halaman web + 2 gambar` atau
   `Sumber: Halaman web (gambar tidak tersedia)`.
6. `Baca ulang` memakai setelan yang sama.

## Pemilihan gambar

Content script mengumpulkan kandidat dari `document.querySelectorAll("img")`
dengan aturan:

- URL harus `http:`, `https:`, atau `data:image/`.
- `naturalWidth >= 100`, `naturalHeight >= 100`, dan luas minimal 20.000 px.
- Tidak tersembunyi (`display:none`, `visibility:hidden`, `hidden`,
  `aria-hidden="true"`).
- Bukan bagian dari `header`, `footer`, `nav`, atau `aside`, kecuali berada di
  dalam `article`, `main`, atau `[role="main"]`.
- Duplikat URL dibuang.
- Maksimal 20 kandidat dikirim ke background; background memilih maksimal 4.
- Prioritas: gambar di dalam `article`/`main`/`[role="main"]` lebih dulu, lalu
  urutan dokumen.
- Label diambil dari `figcaption`, lalu `alt`, dipotong 120 karakter. Jika
  kosong, dipakai `Gambar N`.

Gambar `data:` yang lebih dari 2MB dilewati agar pesan antar-script tidak
membengkak.

## Kompresi

Diproses di background/service worker:

1. Fetch gambar dengan `credentials: "include"`, timeout 10 detik.
2. Tolak jika bukan `image/*` atau blob lebih dari 8MB.
3. Decode dengan `createImageBitmap`.
4. Perkecil sisi terpanjang ke maksimal 1280px. Tidak memperbesar gambar kecil.
5. Jika sumber PNG dan luas <= 1,5MP, coba encode PNG. Pakai PNG bila hasilnya
   <= 400KB (paling tajam untuk diagram). Selain itu pakai JPEG.
6. JPEG memakai latar putih (agar PNG transparan tidak jadi hitam), lalu
   quality 0.82. Jika masih > 350KB, ulangi 1024px/0.75, lalu 768px/0.7.
7. Total semua `data:image/...;base64` dibatasi 1,2 juta karakter. Gambar yang
   melewati batas dibuang.
8. Hasil dikirim sebagai data URL; tidak ada URL gambar asli yang dikirim ke
   model.

Perkiraan: diagram 1280px biasanya 100-300KB; foto 1280px sekitar 150-350KB.
Empat gambar masih di bawah 1,2MB.

## Format pesan

Teks saja tidak berubah:

```js
{ role: "user", content: "Teks dari halaman web:\n\n..." }
```

Dengan gambar, `content` menjadi array:

```js
[
  { type: "text", text: "Teks dari halaman web:\n\n..." },
  { type: "text", text: "Gambar 1: diagram menara BTS" },
  { type: "image_url", image_url: { url: "data:image/png;base64,...", detail: "high" } },
  { type: "text", text: "Gambar 2: spektrum gelombang elektromagnetik" },
  { type: "image_url", image_url: { url: "data:image/jpeg;base64,...", detail: "high" } }
]
```

System prompt tetap sama. Label membantu model menghubungkan pertanyaan
"Gambar 1" dengan gambar yang dikirim.

## UI dan penyimpanan

- `DEFAULT_CONFIG.includeImages = false`.
- `normalizeConfig` memaksa nilai boolean; config lama otomatis false.
- Toggle di footer panel: `Sertakan gambar`, checkbox aksen rust, sebelah
  `Tombol transparan`.
- Mengubah toggle langsung menyimpan `includeImages` ke
  `studyAssistantConfig`, mengikuti pola `buttonStyle`.
- `chrome.storage.onChanged` menyinkronkan toggle antar tab.
- Popup tetap teks saja dan tidak membaca `includeImages`.
- Panel menampilkan `Menyiapkan teks dan gambar...` saat mode gambar aktif,
  lalu meta berisi jumlah gambar yang berhasil.
- Jika tidak ada gambar yang lolos filter, pertanyaan tetap berjalan dengan
  teks dan meta `Sumber: Halaman web (tidak ada gambar)`.

## Error dan kompatibilitas

- Gambar yang gagal di-fetch/di-decode dilewati; sisanya tetap dikirim.
- Jika semua gambar gagal, teks tetap dikirim.
- Jika API menolak format gambar (HTTP 400/422) saat ada gambar, pesan error
  ditambah: "Model ini sepertinya tidak mendukung gambar. Pilih model vision
  di Pengaturan."
- Model harus mendukung vision. Extension tidak bisa mendeteksi kemampuan
  model sebelum request.
- Kunci `studyAssistantConfig` dan `floatingButtonPosition` tidak berubah.
- Versi manifest naik ke `1.3.0`.
- Tidak ada permission baru; `host_permissions` http/https sudah cukup untuk
  fetch gambar.

## File yang disentuh

- `src/core/images.js` (baru): helper murni `fitWithin`, `selectCandidates`,
  dan `prepareImages` untuk fetch/kompres.
- `src/core/config.js`: field `includeImages`.
- `src/core/extractor.js`: `buildStudyMessages` menerima gambar.
- `src/background.js`: terima kandidat gambar, panggil `prepareImages`, kirim
  hasil ke model.
- `src/content.js`: toggle footer, kumpulkan kandidat `<img>`, kirim bersama
  `ASK_AI`.
- `manifest.json`: versi `1.3.0`.
- `tests/config.test.js`, `tests/images.test.js`, `tests/extractor.test.js`,
  `tests/static.test.js`.
- Desain ini dan rencana implementasi.

## Verifikasi

- `npm test` hijau.
- `node --check` untuk file JS yang berubah.
- Test unit: `fitWithin` tidak memperbesar, `selectCandidates` membuang gambar
  kecil/duplikat/tersembunyi dan memilih maksimal 4, `buildStudyMessages`
  menghasilkan array hanya saat ada gambar.
- Test integrasi headless: halaman dengan 2 gambar + server API mock yang
  merekam body request. Pastikan body berisi 2 `image_url`, ukuran tiap data
  URL di bawah batas, dan teks tetap ada.
- Verifikasi manual di HP: soal dengan diagram, toggle mati (teks saja), toggle
  hidup (jawaban menyebut isi diagram), `Baca ulang`, dan pindah tab.

## Catatan performa

Pipeline lokal teks terukur sekitar 20ms, jadi mode teks tidak diubah. Mode
gambar menambah waktu fetch + kompres, diperkirakan di bawah 2 detik untuk 4
gambar. Latensi jawaban tetap didominasi model/API.
