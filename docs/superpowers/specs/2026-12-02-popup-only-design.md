# Desain: Mode Popup-Only (tanpa elemen di halaman)

Tanggal: 2026-12-02
Status: selesai
Branch: `feat/popup-only`

## Intent

Situs web tidak boleh tahu ekstensi ini terpasang. Selama tombol melayang atau panel ditempel ke DOM, situs bisa menemukan elemen asing, membaca isi panel, atau memicu klik. Karena itu seluruh UI pindah ke popup toolbar. Halaman hanya dibaca saat pengguna meminta, tanpa menambah elemen apa pun.

## Tujuan

- Tidak ada `HOST_ID`, shadow root, tombol, panel, atau style ekstensi di DOM halaman.
- Content script hanya mengekstrak teks dan (opsional) gambar saat diminta popup.
- Popup menjadi satu-satunya UI: status, toggle gambar, tombol baca, jawaban, salin.
- Mode gambar dan fallback model vision tetap berjalan.
- Jawaban terakhir bisa dilihat lagi saat popup dibuka kembali.
- Tombol "Buka di tab" untuk jawaban panjang, memakai halaman ekstensi terpisah.
- Tidak ada permission baru.

## Bukan tujuan

- Side panel atau keyboard shortcut.
- Menjamin 100% tidak terdeteksi lewat side channel browser. Yang dihilangkan adalah jejak DOM yang bisa dibaca situs.
- Mempertahankan tombol melayang, mode transparan, atau posisi tombol.
- Update listing dan screenshot Chrome Web Store (dilakukan setelah fitur terbukti).

## Pendekatan

1. **Popup-only (dipilih).** Hapus seluruh UI halaman. Content script hanya menerima pesan `EXTRACT_PAGE_TEXT`; jika `includeImages` true, content script mengembalikan hasil `ABAI_IMAGE_PICKER.imagesForRequest`.
2. **Tombol muncul saat dipanggil.** Tetap ada elemen di DOM saat dipakai, jadi situs bisa mendeteksinya. Tidak dipilih.
3. **Samarkan UI halaman.** Shadow root tertutup dan ID acak hanya menyulitkan deteksi, bukan menghilangkan. Tidak dipilih.

## Perilaku

- Klik ikon ekstensi membuka popup. Tidak ada perubahan visual di halaman.
- Popup menampilkan status model dan toggle "Sertakan gambar di halaman".
- "Baca & jelaskan" mengirim teks halaman atau teks terpilih, plus maksimal 4 gambar jika toggle aktif.
- Jawaban tampil di kotak popup. `imageWarning` dari background tampil sebagai notice.
- "Salin jawaban" dan "Buka di tab" tersedia setelah ada jawaban.
- Jawaban terakhir disimpan di `chrome.storage.session` dan dipulihkan saat popup dibuka lagi pada tab dan halaman yang sama. Data hilang saat browser ditutup.
- Jika popup ditutup saat permintaan berjalan, permintaan tidak dijamin selesai; ini batasan popup.

## Perubahan teknis

- `src/content.js`: sisakan ekstraksi teks, pengumpulan gambar, dan listener `EXTRACT_PAGE_TEXT`. Hapus panel, tombol, drag, storage listener, dan CSS.
- `popup.html` / `src/popup.js`: tambah toggle gambar, notice, meta, simpan jawaban terakhir, tombol buka tab. Hapus toggle tombol melayang.
- `answer.html` / `src/answer.js`: halaman ekstensi untuk jawaban panjang.
- `options.html` / `src/options.js`: hapus toggle "Tampilkan tombol Ask AI".
- `src/core/config.js`: hapus `showFloatingButton` dan `buttonStyle`. Kunci lama di storage diabaikan.
- `manifest.json`: hapus `src/core/floating-button.js` dari content script; versi `1.4.0`.
- Hapus `src/core/floating-button.js` dan `tests/floating-button.test.js`.
- `PRIVACY.md`: jelaskan jawaban terakhir disimpan sementara di `chrome.storage.session` dan hanya dipulihkan di tab yang sama.
- `README.md` dan `store/listing.md`: sesuaikan dengan UI popup-only.

## Tes

- `npm test` hijau.
- `node --check` untuk file JS yang berubah.
- Static test: content script tidak membuat elemen/DOM UI; popup mengirim gambar dan menyimpan jawaban; manifest tidak memuat helper tombol.
- Manual di HP: buka popup, jawab teks, jawab gambar, salin, buka tab, tutup/buka popup, pastikan halaman tidak punya elemen `asisten-belajar-ai-root`.
