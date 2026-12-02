# Desain: Tombol Melayang "Tanya AI" — ikon saja, bisa digeser, gaya terlihat/transparan

Tanggal: 2026-12-02
Status: disetujui di percakapan

## Intent

Tombol melayang di pojok kanan bawah mengganggu secara visual, tapi fiturnya masih
dipakai. Pemilik ingin tombolnya bisa **disembunyikan secara visual tanpa
kehilangan fungsi klik**, dan bisa **dipindahkan** agar tidak menutupi konten
halaman.

## Tujuan

- Di panel jawaban (yang muncul setelah tombol ditekan) ada kontrol **"Tombol transparan"**:
  Terlihat (default) atau Transparan (tak terlihat, tetap bisa diklik). Tidak
  ditaruh di halaman Pengaturan.
- Tombol berbentuk **bulat ikon bintang (sparkle)** — teks "Tanya AI" dihapus.
  Label aksesibilitas tetap "Tanya AI".
- Tombol bisa **digeser** dengan mouse/touch; posisinya **diingat** lintas reload,
  situs, dan sesi browser.
- Klik (tanpa geser) tetap membuka panel jawaban.
- Panel jawaban otomatis membuka ke bawah bila tombol berada dekat tepi atas.

## Bukan tujuan

- Mengubah alur API, model, atau prompt.
- Menambah permission baru (tetap `storage` + `activeTab`).
- Menambah build step atau framework.

## Pendekatan yang dipertimbangkan

1. **Selalu transparan (paku di kode).** Paling sederhana, tapi pemilik ingin
   bisa memilih; juga sulit menemukan tombol saat lupa posisinya.
2. **Transparan + muncul samar saat hover.** Kompromi; ditolak karena pemilik
   memilih hilang total saat mode transparan.
3. **Kontrol di panel tombol (dipilih, revisi pemilik).** Fleksibel: Terlihat
   untuk dipakai normal, Transparan untuk tampilan bersih; kontrol ada di panel
   yang terbuka saat tombol ditekan. Checkbox lama di popup tetap menyembunyikan
   total.

## Keputusan

- Config baru `buttonStyle: "visible" | "transparent"` (default `"visible"`),
  divalidasi di `normalizeConfig`.
- `src/content.js`: checkbox `#transparentToggle` berlabel "Tombol transparan" di
  footer panel jawaban; mengubah `buttonStyle` dan menyimpannya ke
  `studyAssistantConfig`.
- `src/content.js`: tombol bulat 46px berisi SVG bintang putih; kelas `transparent`
  memberi `opacity: 0` (area klik tetap).
- Geser memakai Pointer Events dengan ambang 6px; di bawah ambang = klik.
  Posisi disimpan di `chrome.storage.local` kunci `floatingButtonPosition`
  sebagai `{ left, top }`, di-clamp ke dalam viewport saat dimuat/resize.
- Panel: bila ruang di atas tombol kurang, panel dirender di bawah tombol;
  perataan horizontal mengikuti sisi layar yang lebih lapang.

## Berkas yang disentuh

- `manifest.json` (naik versi ke 1.1.0)
- `src/core/config.js`
- `src/core/floating-button.js` (baru)
- `src/content.js`
- `src/options.js` (hanya mempertahankan `buttonStyle` saat menyimpan)
