# Kebijakan Privasi / Privacy Policy

Terakhir diperbarui: 2 Desember 2026

Ask AI - Baca Halaman membaca halaman atas permintaan pengguna dan mengirim teks (dan gambar, jika diaktifkan) ke API AI yang dikonfigurasi pengguna.

## Data yang diproses

- Teks halaman atau teks yang dipilih.
- Judul halaman.
- Maksimal 4 gambar dari halaman jika "Sertakan gambar di halaman" aktif.
- Alamat API, nama model, dan API key yang disimpan di Setelan.

## Cara penggunaan

Data halaman hanya dikirim saat pengguna menekan tombol "Baca & jelaskan" di popup. Data dikirim ke endpoint API yang diisi pengguna, bukan ke server milik pengembang. API key disimpan di `chrome.storage.local` dan hanya dipakai untuk header Authorization ke endpoint tersebut. Ekstensi tidak menyimpan teks halaman. Jawaban terakhir disimpan sementara di `chrome.storage.session` dan hilang saat browser ditutup.

## Yang tidak dilakukan

- Tidak ada analitik, iklan, atau pelacakan.
- Tidak menjual data pengguna.
- Tidak memakai data untuk penilaian kredit atau tujuan yang tidak terkait dengan fungsi ekstensi.
- Tidak membagikan data ke pihak lain selain endpoint API yang dipilih pengguna.

## Penyimpanan

Setelan dan API key tersimpan lokal di browser. Jawaban terakhir disimpan sementara di `chrome.storage.session` dan hilang saat browser ditutup. Menghapus ekstensi atau data ekstensi akan menghapus setelan. Penyimpanan di sisi penyedia API mengikuti kebijakan penyedia tersebut.

## Limited Use

Penggunaan informasi yang diterima dari Chrome API mengikuti Chrome Web Store User Data Policy, termasuk persyaratan Limited Use.

## Kontak

Buka issue di https://github.com/Rahmat-Rifai/sys/issues.

---

# Privacy Policy (English)

Last updated: December 2, 2026

Ask AI - Baca Halaman reads a page at the user's request and sends text (and images, when enabled) to the AI API configured by the user.

- Data processed: page text or selected text, page title, up to 4 page images when "Include images" is enabled, and the API URL, model name, and API key saved in Settings.
- Page data is sent only when the user clicks "Read & explain" in the popup. It goes to the API endpoint entered by the user, not to a developer server. The API key is stored in `chrome.storage.local` and used only in the Authorization header for that endpoint. The extension does not store page text. The last answer is kept temporarily in `chrome.storage.session` and cleared when the browser closes.
- No analytics, ads, or tracking. No selling or sharing of user data other than to the API endpoint chosen by the user. No use for creditworthiness or unrelated purposes.
- Settings and the API key are stored locally. The last answer is kept temporarily in `chrome.storage.session` and cleared when the browser closes. Removing the extension or its data deletes the settings. Retention by the API provider is governed by that provider's policy.
- Use of information received from Chrome APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

Contact: https://github.com/Rahmat-Rifai/sys/issues
